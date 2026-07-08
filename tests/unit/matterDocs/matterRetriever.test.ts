import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MatterService } from '../../../src/main/db/matterService'
import { MatterDocumentService } from '../../../src/main/matterDocs/matterDocumentService'
import { MatterRetriever } from '../../../src/main/matterDocs/matterRetriever'
import { EMBEDDING_MODEL } from '../../../src/shared/llm/modelCatalog'

const FIX = join(__dirname, '../../fixtures/matterDocs')
const read = (name: string): Buffer => readFileSync(join(FIX, name))

const dek = Buffer.alloc(32, 0xab)

// Keyword-based embedder shared by ingestion AND query, so a query embeds close
// to the chunk that mentions the same keyword — deterministic, offline, no model.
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

let userDataDir: string
let matters: MatterService
let docs: MatterDocumentService
let retriever: MatterRetriever

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-matret-'))
  matters = new MatterService({ userDataDir, dek })
  const embedder = keywordEmbedder()
  docs = new MatterDocumentService({ userDataDir, dek, matterService: matters, embedder })
  retriever = new MatterRetriever({ matterService: matters, embedder })
})

afterEach(() => {
  matters.dispose()
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('MatterRetriever.search', () => {
  it('retrieves the uploaded document that best matches the query (AC#3)', async () => {
    const matter = matters.createMatter('Search')
    const pdf = await docs.uploadDocument({ matterId: matter.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })
    await docs.uploadDocument({ matterId: matter.matterId, filename: 'sample.docx', bytes: read('sample.docx') })

    const hits = await retriever.search(matter.matterId, 'motion by the plaintiff')
    expect(hits.length).toBeGreaterThan(0)
    // The nearest hit is a chunk of the PDF (which mentions "plaintiff").
    expect(hits[0].documentId).toBe(pdf.documentId)
    expect(hits[0].content.toLowerCase()).toContain('plaintiff')
    // Distances are non-decreasing (ordered by nearest first).
    for (let i = 1; i < hits.length; i++) {
      expect(hits[i].distance).toBeGreaterThanOrEqual(hits[i - 1].distance)
    }
  })

  it('returns nothing for a matter with no indexed documents', async () => {
    const empty = matters.createMatter('Empty')
    expect(await retriever.search(empty.matterId, 'anything')).toEqual([])
  })

  it('respects the k limit', async () => {
    const matter = matters.createMatter('Limited')
    await docs.uploadDocument({ matterId: matter.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })
    await docs.uploadDocument({ matterId: matter.matterId, filename: 'sample.docx', bytes: read('sample.docx') })

    const hits = await retriever.search(matter.matterId, 'plaintiff', 1)
    expect(hits).toHaveLength(1)
  })

  it('fuses an FTS5/BM25 keyword leg with the vector leg (DR-003 hybrid search), so an exact literal-term match wins a vector tie', async () => {
    // Two chunks that are indistinguishable to the (deterministic, test-only)
    // embedder above — neither mentions a KEYWORDS term, so both get the exact
    // same fallback embedding and tie at distance 0 in a vector-only search.
    // Only chunk_text/FTS5 (bm25) can tell them apart by literal term overlap
    // with the query, which is exactly what DR-003 requires hybrid search for.
    const matter = matters.createMatter('Hybrid')
    const db = matters.getConnection(matter.matterId)
    const embedder = keywordEmbedder()
    const insertChunk = db.prepare(
      'INSERT INTO chunks (chunk_id, document_id, ordinal, content, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    const insertVector = db.prepare('INSERT INTO chunk_vectors(rowid, embedding) VALUES (?, ?)')
    const insertText = db.prepare('INSERT INTO chunk_text(rowid, body) VALUES (?, ?)')

    // Relevant chunk inserted with the LOWER rowid, irrelevant with the higher
    // one, so a vector-only tie break that favors the later-inserted/higher
    // rowid (observed behavior of the underlying vec0 KNN scan) would wrongly
    // rank the irrelevant chunk first absent the BM25 leg.
    const relevant = { id: 1, documentId: 'docB', ordinal: 0, content: 'A dispute arose over widget pricing terms.' }
    const irrelevant = { id: 2, documentId: 'docC', ordinal: 0, content: 'The invoice was late again.' }
    for (const row of [relevant, irrelevant]) {
      const [vector] = await embedder.embed([row.content])
      insertChunk.run(row.id, row.documentId, row.ordinal, row.content, new Date().toISOString())
      insertVector.run(BigInt(row.id), JSON.stringify(vector))
      insertText.run(BigInt(row.id), row.content)
    }

    const hits = await retriever.search(matter.matterId, 'widget pricing dispute', 2)
    expect(hits[0].documentId).toBe('docB')
  })
})
