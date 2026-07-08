import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MatterService } from '../../../../src/main/db/matterService'
import { MatterDocumentService } from '../../../../src/main/matterDocs/matterDocumentService'
import { buildMatterCitationRegistry } from '../../../../src/main/rag/citations/matterCitationRegistry'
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
  it('indexes every chunk of the matter by (documentId, ordinal) for round-trip verification', async () => {
    const matter = matters.createMatter('Cite')
    const doc = await docs.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: read('sample.pdf'),
    })

    const registry = buildMatterCitationRegistry(matters, matter.matterId)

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
    const registry = buildMatterCitationRegistry(matters, matter.matterId)

    expect(registry.lookup('no-such-doc', 0)).toBeUndefined()
  })

  it('verifies against the WHOLE matter chunk set, not just a retrieved subset (a real-but-unretrieved anchor still verifies)', async () => {
    const matter = matters.createMatter('Whole')
    const doc = await docs.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: read('sample.pdf'),
    })
    const db = matters.getConnection(matter.matterId)
    const rows = db.prepare('SELECT ordinal FROM chunks WHERE document_id = ? ORDER BY ordinal').all(doc.documentId) as Array<{ ordinal: number }>

    const registry = buildMatterCitationRegistry(matters, matter.matterId)

    // Every stored ordinal is present in the registry.
    for (const { ordinal } of rows) {
      expect(registry.lookup(doc.documentId, ordinal)).toBeDefined()
    }
  })
})
