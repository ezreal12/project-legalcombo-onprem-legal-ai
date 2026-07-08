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
})
