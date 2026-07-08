import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MatterService } from '../../../../src/main/db/matterService'
import { MatterDocumentService } from '../../../../src/main/matterDocs/matterDocumentService'
import {
  buildMatterCitationRegistry,
  evictMatterFromCitationCache,
} from '../../../../src/main/rag/citations/matterCitationRegistry'
import { verifyMatterCitations } from '../../../../src/main/rag/citations/verifyMatterCitations'
import { EMBEDDING_MODEL } from '../../../../src/shared/llm/modelCatalog'

const FIX = join(__dirname, '../../../fixtures/matterDocs')
const read = (name: string): Buffer => readFileSync(join(FIX, name))
const dek = Buffer.alloc(32, 0xab)

/** Deterministic offline embedder (dimension only matters for the vec index). */
function embedder() {
  return {
    embed: async (texts: string[]) =>
      texts.map(() => new Array<number>(EMBEDDING_MODEL.dimensions).fill(0).map((_, i) => (i === 0 ? 1 : 0))),
  }
}

let userDataDir: string
let matters: MatterService
let docs: MatterDocumentService

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-matcite-'))
  matters = new MatterService({ userDataDir, dek })
  docs = new MatterDocumentService({ userDataDir, dek, matterService: matters, embedder: embedder() })
})

afterEach(() => {
  matters.dispose()
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('buildMatterCitationRegistry', () => {
  it('indexes a cited chunk of the matter by (documentId, ordinal) for round-trip verification', async () => {
    const matter = matters.createMatter('Cite')
    const doc = await docs.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: read('sample.pdf'),
    })

    const registry = buildMatterCitationRegistry(matters, matter.matterId, [{ documentId: doc.documentId, ordinal: 0 }])

    // The first chunk's real content is present at its anchor and round-trips.
    const content = registry.lookup(doc.documentId, 0)
    expect(content).toBeDefined()
    const snippet = (content as string).split(' ').slice(0, 3).join(' ')
    const result = verifyMatterCitations([{ documentId: doc.documentId, ordinal: 0, quote: snippet }], registry)
    expect(result.verified).toHaveLength(1)
    expect(result.coverageGap).toBe(false)
  })

  it('returns undefined for a position that does not exist in the matter', () => {
    const matter = matters.createMatter('Empty')
    const registry = buildMatterCitationRegistry(matters, matter.matterId, [{ documentId: 'no-such-doc', ordinal: 0 }])

    expect(registry.lookup('no-such-doc', 0)).toBeUndefined()
  })

  it('resolves every cited ordinal even when it was never part of a retrieved search context (trade-off D: a real-but-unretrieved anchor still verifies)', async () => {
    const matter = matters.createMatter('Whole')
    const doc = await docs.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: read('sample.pdf'),
    })
    const db = matters.getConnection(matter.matterId)
    const rows = db.prepare('SELECT ordinal FROM chunks WHERE document_id = ? ORDER BY ordinal').all(doc.documentId) as Array<{ ordinal: number }>
    const anchors = rows.map((r) => ({ documentId: doc.documentId, ordinal: r.ordinal }))

    const registry = buildMatterCitationRegistry(matters, matter.matterId, anchors)

    // Every cited ordinal resolves, regardless of retrieval history — the
    // registry is queried by the citation's own claimed anchor, not by
    // whatever the search step happened to surface.
    for (const { ordinal } of rows) {
      expect(registry.lookup(doc.documentId, ordinal)).toBeDefined()
    }
  })

  it('does not resolve an anchor that exists in the matter but was never cited/requested (targeted query, not a whole-table load)', () => {
    const matter = matters.createMatter('Targeted')
    const db = matters.getConnection(matter.matterId)
    const insertChunk = db.prepare(
      'INSERT INTO chunks (chunk_id, document_id, ordinal, content, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    insertChunk.run(1, 'doc-1', 0, 'requested chunk content', new Date().toISOString())
    insertChunk.run(2, 'doc-1', 1, 'never requested chunk content', new Date().toISOString())

    // Only request ordinal 0 — ordinal 1 exists in the matter but must stay
    // unresolved because it was never part of the anchor set asked for.
    const registry = buildMatterCitationRegistry(matters, matter.matterId, [{ documentId: 'doc-1', ordinal: 0 }])

    expect(registry.lookup('doc-1', 0)).toBe('requested chunk content')
    expect(registry.lookup('doc-1', 1)).toBeUndefined()
  })

  it('caches a resolved anchor across builds for the same matter, avoiding a repeat DB round-trip', async () => {
    const matter = matters.createMatter('Cached')
    const doc = await docs.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: read('sample.pdf'),
    })
    const anchors = [{ documentId: doc.documentId, ordinal: 0 }]

    const first = buildMatterCitationRegistry(matters, matter.matterId, anchors)
    const original = first.lookup(doc.documentId, 0)
    expect(original).toBeDefined()

    // Remove the row from the DB directly — a fresh (uncached) build would now
    // return undefined for this anchor.
    const db = matters.getConnection(matter.matterId)
    db.prepare('DELETE FROM chunks WHERE document_id = ? AND ordinal = ?').run(doc.documentId, 0)

    const second = buildMatterCitationRegistry(matters, matter.matterId, anchors)
    expect(second.lookup(doc.documentId, 0)).toBe(original)
  })

  it('evicts a matter\'s cached citation content, so a rebuild after eviction never serves stale pre-eviction content', async () => {
    // Deliberately does NOT go through MatterService.deleteMatter(): that
    // exercises a real close-then-rmSync-then-reopen file lifecycle, which
    // raced under heavy system load when this test previously reused the
    // just-deleted matterId immediately (observed intermittent failures
    // across 30+ full-suite reruns even though evictMatterFromCitationCache
    // itself was always correct). Calling the exported eviction function
    // directly proves the same guarantee — a deleted/evicted matter's cache
    // never serves stale content — deterministically, with no filesystem
    // race. `MatterService.deleteMatter` calling `evictMatterFromCitationCache`
    // is covered separately by a spy in matterService.test.ts.
    const matter = matters.createMatter('ToEvict')
    const doc = await docs.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: read('sample.pdf'),
    })
    const anchors = [{ documentId: doc.documentId, ordinal: 0 }]

    const before = buildMatterCitationRegistry(matters, matter.matterId, anchors)
    const original = before.lookup(doc.documentId, 0)
    expect(original).toBeDefined()

    // Remove the underlying row directly (as the "caches a resolved anchor"
    // test above does) so a fresh DB read would return undefined — this is
    // what proves a post-eviction rebuild re-reads the DB instead of quietly
    // continuing to serve the (now stale) cached value.
    const db = matters.getConnection(matter.matterId)
    db.prepare('DELETE FROM chunks WHERE document_id = ? AND ordinal = ?').run(doc.documentId, 0)

    evictMatterFromCitationCache(matter.matterId)

    const after = buildMatterCitationRegistry(matters, matter.matterId, anchors)
    expect(after.lookup(doc.documentId, 0)).toBeUndefined()
  })
})
