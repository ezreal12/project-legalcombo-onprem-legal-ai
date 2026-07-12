// TASK-023: dedicated "lock-in" regression suite proving matter A's content
// never surfaces in matter B's results, exercising the REAL separated storage
// (real MatterService/MatterDocumentService/MatterRetriever/composition
// seams) end-to-end rather than mocks that assume isolation by construction
// (DR-003: isolation must be guaranteed by physical file separation, not a
// query-time filter). Complements the narrower isolation checks already
// embedded in matterDocumentService.test.ts / matterRetriever.test.ts by
// covering every seam TASK-022 built on top of the per-matter store in one
// place, plus the filesystem-level guarantee (Action Item 2).

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MatterService } from '../../../src/main/db/matterService'
import { MatterDocumentService } from '../../../src/main/matterDocs/matterDocumentService'
import { MatterRetriever } from '../../../src/main/matterDocs/matterRetriever'
import { matterSourceRetriever } from '../../../src/main/rag/search/matterSourceRetriever'
import { combinedRetriever } from '../../../src/main/rag/search/combinedRetriever'
import { buildMatterCitationRegistry } from '../../../src/main/rag/citations/matterCitationRegistry'
import { matterDocsDir } from '../../../src/main/matterDocs/matterBlobPaths'
import { matterDbPath, matterFilePaths } from '../../../src/main/db/matterPaths'
import { EMBEDDING_MODEL } from '../../../src/shared/llm/modelCatalog'
import type { Retriever } from '../../../src/shared/rag/retrieval'
import type { HitLookup } from '../../../src/shared/rag/search'

const FIX = join(__dirname, '../../fixtures/matterDocs')
const read = (name: string): Buffer => readFileSync(join(FIX, name))

const dek = Buffer.alloc(32, 0xab)

// Keyword-based embedder shared by ingestion AND query (same pattern as
// matterRetriever.test.ts), so a query embeds close to the chunk mentioning
// the same keyword — deterministic, offline, no model. sample.pdf mentions
// "plaintiff", sample.docx mentions "agreement".
const KEYWORDS = ['plaintiff', 'agreement']
function keywordEmbedder() {
  return {
    embed: async (texts: string[]) =>
      texts.map((t) => {
        const v = new Array<number>(EMBEDDING_MODEL.dimensions).fill(0)
        let matched = false
        KEYWORDS.forEach((kw, i) => {
          if (t.toLowerCase().includes(kw)) {
            v[i] = 1
            matched = true
          }
        })
        if (!matched) v[EMBEDDING_MODEL.dimensions - 1] = 1
        return v
      }),
  }
}

function fakeCorpusRetriever(): Retriever & HitLookup {
  return {
    search: async () => [],
    fetchByIds: async () => [],
  }
}

let userDataDir: string
let matters: MatterService
let docs: MatterDocumentService
let retriever: MatterRetriever

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-matiso-'))
  matters = new MatterService({ userDataDir, dek })
  docs = new MatterDocumentService({ userDataDir, dek, matterService: matters, embedder: keywordEmbedder() })
  retriever = new MatterRetriever({ matterService: matters, embedder: keywordEmbedder() })
})

afterEach(() => {
  matters.dispose()
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('matter isolation (TASK-023 lock-in, PRD-MTR-REQ-002)', () => {
  it('an end-to-end upload to matter A never appears when querying matter B, and vice versa', async () => {
    const a = matters.createMatter('Matter A')
    const b = matters.createMatter('Matter B')
    const pdfA = await docs.uploadDocument({ matterId: a.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })
    const docxB = await docs.uploadDocument({ matterId: b.matterId, filename: 'sample.docx', bytes: read('sample.docx') })

    // Query B with a term crafted to match A's content strongly.
    const hitsInB = await retriever.search(b.matterId, 'plaintiff')
    expect(hitsInB.some((h) => h.documentId === pdfA.documentId)).toBe(false)

    // Symmetric: query A with a term crafted to match B's content strongly.
    const hitsInA = await retriever.search(a.matterId, 'agreement')
    expect(hitsInA.some((h) => h.documentId === docxB.documentId)).toBe(false)

    // Sanity: an isolation test that would also pass on an empty/broken
    // search is worthless — each matter's own upload IS found in its own scope.
    const ownB = await retriever.search(b.matterId, 'agreement')
    expect(ownB.some((h) => h.documentId === docxB.documentId)).toBe(true)
    const ownA = await retriever.search(a.matterId, 'plaintiff')
    expect(ownA.some((h) => h.documentId === pdfA.documentId)).toBe(true)
  })

  it('never returns matter A content even for the exact same distinctive phrase indexed in both matters (rules out isolation-by-differing-content)', async () => {
    const a = matters.createMatter('Shared Vocab A')
    const b = matters.createMatter('Shared Vocab B')
    const embedder = keywordEmbedder()
    const phrase = 'The zephyrine covenant governs this dispute.'

    for (const [matter, docId] of [
      [a, 'docA'],
      [b, 'docB'],
    ] as const) {
      const db = matters.getConnection(matter.matterId)
      const [vector] = await embedder.embed([phrase])
      db.prepare('INSERT INTO chunks (chunk_id, document_id, ordinal, content, created_at) VALUES (?, ?, ?, ?, ?)').run(
        1,
        docId,
        0,
        phrase,
        new Date().toISOString(),
      )
      db.prepare('INSERT INTO chunk_vectors(rowid, embedding) VALUES (?, ?)').run(BigInt(1), JSON.stringify(vector))
      db.prepare('INSERT INTO chunk_text(rowid, body) VALUES (?, ?)').run(BigInt(1), phrase)
    }

    const hitsInB = await retriever.search(b.matterId, 'zephyrine covenant')
    expect(hitsInB.length).toBeGreaterThan(0)
    expect(hitsInB.every((h) => h.documentId === 'docB')).toBe(true)
    expect(hitsInB.some((h) => h.documentId === 'docA')).toBe(false)
  })

  it('matterSourceRetriever never surfaces another matter\'s hits through its namespaced ids', async () => {
    const a = matters.createMatter('Source A')
    const b = matters.createMatter('Source B')
    const pdfA = await docs.uploadDocument({ matterId: a.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })
    const docxB = await docs.uploadDocument({ matterId: b.matterId, filename: 'sample.docx', bytes: read('sample.docx') })

    const bSource = matterSourceRetriever(retriever, b.matterId)
    const hits = await bSource.search('plaintiff')

    // Sanity: a search that would also pass on an empty/broken search is
    // worthless — matter B's own upload IS found (the vector leg returns its
    // sole indexed chunk as the nearest neighbor even for an off-topic query).
    expect(hits.some((h) => h.metadata.documentId === docxB.documentId)).toBe(true)
    expect(hits.every((h) => h.id.startsWith(`matter:${b.matterId}:`))).toBe(true)
    expect(hits.some((h) => h.metadata.documentId === pdfA.documentId)).toBe(false)
  })

  it('combinedRetriever never fuses another matter\'s namespaced hits into the result', async () => {
    const a = matters.createMatter('Combined A')
    const b = matters.createMatter('Combined B')
    const pdfA = await docs.uploadDocument({ matterId: a.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })
    const docxB = await docs.uploadDocument({ matterId: b.matterId, filename: 'sample.docx', bytes: read('sample.docx') })

    const combined = combinedRetriever({
      corpus: fakeCorpusRetriever(),
      matter: matterSourceRetriever(retriever, b.matterId),
    })

    const hits = await combined.search('plaintiff')

    // Sanity: a fusion that would also pass on an empty/broken matter leg is
    // worthless — matter B's own upload IS present in the fused result.
    expect(hits.some((h) => h.metadata.documentId === docxB.documentId)).toBe(true)
    expect(hits.every((h) => !h.id.startsWith(`matter:${a.matterId}:`))).toBe(true)
    expect(hits.some((h) => h.metadata.documentId === pdfA.documentId)).toBe(false)
  })

  it('connection-cache eviction/reopen churn never cross-wires matter content', async () => {
    const churnMatters = new MatterService({ userDataDir, dek, maxOpenConnections: 1 })
    const churnDocs = new MatterDocumentService({
      userDataDir,
      dek,
      matterService: churnMatters,
      embedder: keywordEmbedder(),
    })
    const churnRetriever = new MatterRetriever({ matterService: churnMatters, embedder: keywordEmbedder() })
    try {
      const a = churnMatters.createMatter('Churn A')
      const pdfA = await churnDocs.uploadDocument({ matterId: a.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })

      // Opening B evicts A's cached connection (maxOpenConnections: 1).
      const b = churnMatters.createMatter('Churn B')
      await churnDocs.uploadDocument({ matterId: b.matterId, filename: 'sample.docx', bytes: read('sample.docx') })
      expect(churnMatters.openConnectionCount).toBe(1)

      // Querying A again forces a reopen through the LRU cache; it must still
      // return only A's own content, never anything cross-wired from B.
      const hitsInA = await churnRetriever.search(a.matterId, 'plaintiff')
      expect(hitsInA.some((h) => h.documentId === pdfA.documentId)).toBe(true)
      expect(hitsInA.every((h) => h.documentId === pdfA.documentId)).toBe(true)
    } finally {
      churnMatters.dispose()
    }
  })

  it('the process-wide citation registry cache never serves matter B content for a colliding (documentId, ordinal) key claimed by matter A', async () => {
    // Both services mint the SAME documentId ("doc-1") for their first upload,
    // producing a realistic collision surface against the cache key
    // `${matterId}:${documentId}#${ordinal}`.
    const collidingDocs = (matterService: MatterService): MatterDocumentService =>
      new MatterDocumentService({
        userDataDir,
        dek,
        matterService,
        embedder: keywordEmbedder(),
        generateId: () => 'doc-1',
      })

    const a = matters.createMatter('Collision A')
    const b = matters.createMatter('Collision B')
    const docsA = collidingDocs(matters)
    const docsB = collidingDocs(matters)
    await docsA.uploadDocument({ matterId: a.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })
    await docsB.uploadDocument({ matterId: b.matterId, filename: 'sample.docx', bytes: read('sample.docx') })

    const registryA = buildMatterCitationRegistry(matters, a.matterId, [{ documentId: 'doc-1', ordinal: 0 }])
    const registryB = buildMatterCitationRegistry(matters, b.matterId, [{ documentId: 'doc-1', ordinal: 0 }])

    const contentA = registryA.lookup('doc-1', 0)
    const contentB = registryB.lookup('doc-1', 0)

    expect(contentA).toBeDefined()
    expect(contentB).toBeDefined()
    expect(contentA).not.toBe(contentB)
    expect(contentA?.toLowerCase()).toContain('plaintiff')
    expect(contentB?.toLowerCase()).toContain('agreement')
  })

  it('filesystem: matter A and matter B blob directories are disjoint, and every DB file plus its WAL/SHM sidecars are genuinely separate files on disk', async () => {
    const a = matters.createMatter('FS A')
    const b = matters.createMatter('FS B')
    const pdfA = await docs.uploadDocument({ matterId: a.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })
    const docxB = await docs.uploadDocument({ matterId: b.matterId, filename: 'sample.docx', bytes: read('sample.docx') })

    const filesA = readdirSync(matterDocsDir(userDataDir, a.matterId))
    const filesB = readdirSync(matterDocsDir(userDataDir, b.matterId))
    expect(filesA).toContain(`${pdfA.documentId}.blob`)
    expect(filesB).toContain(`${docxB.documentId}.blob`)
    expect(filesA.some((f) => filesB.includes(f))).toBe(false)

    const dbPathA = matterDbPath(userDataDir, a.matterId)
    const dbPathB = matterDbPath(userDataDir, b.matterId)
    expect(dbPathA).not.toBe(dbPathB)

    // Real files on disk, not just distinct path strings: the main DB file for
    // each matter exists (WAL/SHM sidecars only exist while the connection is
    // open in WAL mode, so only the main file is asserted unconditionally).
    expect(matterFilePaths(userDataDir, a.matterId)[0]).toBe(dbPathA)
    expect(matterFilePaths(userDataDir, b.matterId)[0]).toBe(dbPathB)
    expect(readFileSync(dbPathA).equals(readFileSync(dbPathB))).toBe(false)
  })
})
