import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { EmbedRequest, EmbedResult, EmbeddingEngine } from '../../../../src/shared/llm/types'
import type { Chunk } from '../../../../src/shared/rag/chunk'
import { buildCorpusIndex } from '../../../../src/main/rag/index/corpusIndexBuilder'
import { CorpusRetriever } from '../../../../src/main/rag/index/corpusRetriever'
import { nodeLanceBinding } from '../../../../src/main/rag/index/nodeLanceBinding'
import { nodeIndexFs } from '../../../../src/main/rag/index/nodeIndexFs'

// A deterministic, offline keyword-count embedder — no model weights. Each
// dimension counts occurrences of a keyword, so texts sharing vocabulary land
// near each other in cosine space. This lets the vector side of hybrid search
// behave meaningfully without any GGUF, and the real FTS index is exercised for
// real by the retriever's fullTextSearch call.
const KEYWORDS = ['2.01', 'voluntary', 'act', 'statute', 'judgment', 'affirmed', 'contract', 'smith']

function keywordVector(text: string): number[] {
  const lower = text.toLowerCase()
  return KEYWORDS.map((kw) => (lower.split(kw).length - 1) + 0.01)
}

const embedder: EmbeddingEngine = {
  async load() {},
  async embed(request: EmbedRequest): Promise<EmbedResult> {
    const vectors = request.texts.map(keywordVector)
    return { vectors, dimensions: KEYWORDS.length }
  },
  async unload() {},
}

function statuteTarget(): Chunk {
  return {
    id: 'stat-2.01#c0',
    documentId: 'stat-2.01',
    parentId: 'stat-2.01#p0',
    level: 'child',
    corpusType: 'statute',
    text: 'A person commits an offense only if he voluntarily engages in a voluntary act.',
    span: { start: 10, end: 87 },
    contextSummary: 'Tex. Penal Code Sec. 2.01 — Requirement of Voluntary Act',
    contextualText:
      'Tex. Penal Code Sec. 2.01 — Requirement of Voluntary Act\n\nA person commits an offense only if he voluntarily engages in a voluntary act.',
    metadata: {
      corpusType: 'statute',
      jurisdiction: 'us-tx',
      documentId: 'stat-2.01',
      documentTitle: 'Requirement of Voluntary Act',
      versionTag: 'tlc-2025-07-01',
      effectiveDate: '1974-01-01',
      citations: [],
      anchorLabel: 'Tex. Penal Code Sec. 2.01',
      sectionNumber: '2.01',
      structure: { code: 'PE', codeName: 'Penal Code', chapter: '2' },
      repealed: false,
    },
  }
}

function statuteParent(): Chunk {
  const text =
    'Sec. 2.01. REQUIREMENT OF VOLUNTARY ACT. A person commits an offense only if he voluntarily engages in conduct, including an act, an omission, or possession.'
  return {
    id: 'stat-2.01#p0',
    documentId: 'stat-2.01',
    parentId: null,
    level: 'parent',
    corpusType: 'statute',
    text,
    span: { start: 0, end: text.length },
    contextSummary: 'Tex. Penal Code Sec. 2.01 — Requirement of Voluntary Act',
    contextualText: `Tex. Penal Code Sec. 2.01 — Requirement of Voluntary Act\n\n${text}`,
    metadata: {
      corpusType: 'statute',
      jurisdiction: 'us-tx',
      documentId: 'stat-2.01',
      documentTitle: 'Requirement of Voluntary Act',
      versionTag: 'tlc-2025-07-01',
      effectiveDate: '1974-01-01',
      citations: [],
      anchorLabel: 'Tex. Penal Code Sec. 2.01',
      sectionNumber: '2.01',
      structure: { code: 'PE', codeName: 'Penal Code', chapter: '2' },
      repealed: false,
    },
  }
}

function distractor(id: string, contextualText: string): Chunk {
  return {
    id,
    documentId: id,
    parentId: null,
    level: 'parent',
    corpusType: 'caselaw',
    text: contextualText,
    span: { start: 0, end: contextualText.length },
    contextSummary: contextualText.slice(0, 20),
    contextualText,
    metadata: {
      corpusType: 'caselaw',
      jurisdiction: 'us-tx',
      documentId: id,
      documentTitle: id,
      versionTag: 'cl-2025-06-30',
      effectiveDate: null,
      citations: ['607 S.W.3d 790'],
      anchorLabel: id,
      court: 'texcrimapp',
    },
  }
}

async function* stream(chunks: Chunk[]): AsyncGenerator<Chunk> {
  for (const c of chunks) yield c
}

describe('CorpusRetriever (real LanceDB, offline)', () => {
  let indexRoot: string

  beforeEach(async () => {
    indexRoot = await mkdtemp(join(tmpdir(), 'corpus-index-'))
    const chunks = [
      distractor('smith', 'Ex parte Smith the judgment of the court of appeals is affirmed'),
      distractor('contract', 'This contract dispute concerns breach and damages'),
      statuteTarget(),
      distractor('other', 'An unrelated opinion about civil procedure and venue'),
    ]
    await buildCorpusIndex({
      indexRoot,
      ingestRunId: 'run-1',
      versionTag: 'tlc-2025-07-01',
      dim: KEYWORDS.length,
      chunks: stream(chunks),
      embedder,
      binding: nodeLanceBinding,
      fs: nodeIndexFs,
      clock: () => performance.now(),
      memoryReader: () => process.memoryUsage(),
    })
  })

  afterEach(async () => {
    await rm(indexRoot, { recursive: true, force: true })
  })

  it('returns the Penal Code 2.01 chunk top-ranked for a hybrid query', async () => {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })

    const hits = await retriever.search('Tex Penal Code 2.01 voluntary act', { limit: 4 })

    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0].id).toBe('stat-2.01#c0')
  })

  it('returns the Penal Code 2.01 chunk top-ranked for a citation-token-only query (offline proxy for the AC query 형법 2.01조)', async () => {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })

    // '형법 2.01조' carries almost no lexical overlap with the (English) corpus
    // body except the citation token '2.01' itself — the README documents
    // that the real AC query resolves via the BM25/FTS side matching that
    // token. A bare '2.01' query is the closest fully-offline proxy for that:
    // it proves the FTS side alone (not semantic similarity from surrounding
    // English words like 'voluntary act') ranks the correct statute chunk
    // top, which is what actually has to hold for the Korean citation query.
    const hits = await retriever.search('2.01', { limit: 4 })

    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0].id).toBe('stat-2.01#c0')
  })

  it('normalizes hits to the RetrievalHit contract with reconstructed metadata', async () => {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })

    const [top] = await retriever.search('Tex Penal Code 2.01 voluntary act', { limit: 4 })

    expect(typeof top.score).toBe('number')
    expect(top.text).toContain('voluntary act')
    expect(top.parentId).toBe('stat-2.01#p0')
    expect(top.level).toBe('child')
    expect(top.metadata.anchorLabel).toBe('Tex. Penal Code Sec. 2.01')
    expect(top.metadata.corpusType).toBe('statute')
    expect(top.metadata.sectionNumber).toBe('2.01')
    expect(top.metadata.structure).toEqual({ code: 'PE', codeName: 'Penal Code', chapter: '2' })
  })

  it('respects the limit', async () => {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })
    const hits = await retriever.search('judgment affirmed', { limit: 2 })
    expect(hits.length).toBeLessThanOrEqual(2)
  })

  it('throws a clear error when no index has been built yet', async () => {
    const empty = await mkdtemp(join(tmpdir(), 'corpus-empty-'))
    try {
      const retriever = new CorpusRetriever({ indexRoot: empty, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })
      await expect(retriever.search('anything')).rejects.toThrow(/no.*index/i)
    } finally {
      await rm(empty, { recursive: true, force: true })
    }
  })

})

// Get-by-id lookup (parent expansion support, TASK-013) + corpus as-of date. A
// dedicated build that INCLUDES the statute parent section — kept separate from
// the ranking suite above so the parent (which shares the child's keywords)
// never perturbs those top-ranked-child assertions.
describe('CorpusRetriever get-by-id + as-of (real LanceDB, offline)', () => {
  let indexRoot: string

  beforeEach(async () => {
    indexRoot = await mkdtemp(join(tmpdir(), 'corpus-byid-'))
    await buildCorpusIndex({
      indexRoot,
      ingestRunId: 'run-1',
      versionTag: 'tlc-2025-07-01',
      dim: KEYWORDS.length,
      chunks: stream([statuteParent(), statuteTarget(), distractor('other', 'unrelated venue opinion')]),
      embedder,
      binding: nodeLanceBinding,
      fs: nodeIndexFs,
      clock: () => performance.now(),
      memoryReader: () => process.memoryUsage(),
    })
  })

  afterEach(async () => {
    await rm(indexRoot, { recursive: true, force: true })
  })

  it('fetches chunks by id (parent lookup for expansion), normalized to RetrievalHit', async () => {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })

    const hits = await retriever.fetchByIds(['stat-2.01#p0'])

    expect(hits).toHaveLength(1)
    expect(hits[0].id).toBe('stat-2.01#p0')
    expect(hits[0].level).toBe('parent')
    expect(hits[0].text).toContain('omission, or possession')
    expect(hits[0].metadata.anchorLabel).toBe('Tex. Penal Code Sec. 2.01')
  })

  it('fetchByIds returns only the matched ids (missing ids are silently absent) and short-circuits on an empty list', async () => {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })

    const found = await retriever.fetchByIds(['stat-2.01#p0', 'does-not-exist'])
    expect(found.map((h) => h.id)).toEqual(['stat-2.01#p0'])

    expect(await retriever.fetchByIds([])).toEqual([])
  })

  it('exposes the corpus as-of date from the live index pointer (not a per-hit effectiveDate)', async () => {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })

    const asOf = await retriever.asOfDate()

    // The build fixture published the pointer with a builtAt timestamp.
    expect(asOf).toBeTruthy()
    expect(() => new Date(asOf as string).toISOString()).not.toThrow()
  })

  it('asOfDate is null when no index has been built yet', async () => {
    const empty = await mkdtemp(join(tmpdir(), 'corpus-empty-'))
    try {
      const retriever = new CorpusRetriever({ indexRoot: empty, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })
      expect(await retriever.asOfDate()).toBeNull()
    } finally {
      await rm(empty, { recursive: true, force: true })
    }
  })
})
