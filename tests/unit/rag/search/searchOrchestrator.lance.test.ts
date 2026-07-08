// End-to-end (real LanceDB, offline): the SearchOrchestrator driven by the real
// CorpusRetriever as BOTH retriever and get-by-id lookup, over a tiny built
// index. Proves the three TASK-013 acceptance criteria together — correct chunk
// ranks high, its parent section is expanded, and the scope banner carries
// jurisdiction / court / as-of date. Uses the same deterministic keyword
// embedder pattern as corpusRetriever.test.ts (no model weights).

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { EmbedRequest, EmbedResult, EmbeddingEngine } from '../../../../src/shared/llm/types'
import type { Chunk } from '../../../../src/shared/rag/chunk'
import { buildCorpusIndex } from '../../../../src/main/rag/index/corpusIndexBuilder'
import { CorpusRetriever } from '../../../../src/main/rag/index/corpusRetriever'
import { nodeIndexFs } from '../../../../src/main/rag/index/nodeIndexFs'
import { nodeLanceBinding } from '../../../../src/main/rag/index/nodeLanceBinding'
import { SearchOrchestrator } from '../../../../src/main/rag/search/searchOrchestrator'

const KEYWORDS = ['2.01', 'voluntary', 'act', 'judgment', 'affirmed', 'contract']

function keywordVector(text: string): number[] {
  const lower = text.toLowerCase()
  return KEYWORDS.map((kw) => lower.split(kw).length - 1 + 0.01)
}

const embedder: EmbeddingEngine = {
  async load() {},
  async embed(request: EmbedRequest): Promise<EmbedResult> {
    return { vectors: request.texts.map(keywordVector), dimensions: KEYWORDS.length }
  },
  async unload() {},
}

const PARENT_TEXT =
  'Sec. 2.01. REQUIREMENT OF VOLUNTARY ACT. A person commits an offense only if he voluntarily engages in conduct, including an act, an omission, or possession. Possession is a voluntary act if the possessor knowingly obtains or receives the thing possessed.'

function statuteParent(): Chunk {
  return {
    id: 'stat-2.01#p0',
    documentId: 'stat-2.01',
    parentId: null,
    level: 'parent',
    corpusType: 'statute',
    text: PARENT_TEXT,
    span: { start: 0, end: PARENT_TEXT.length },
    contextSummary: 'Tex. Penal Code Sec. 2.01',
    contextualText: `Tex. Penal Code Sec. 2.01 — Requirement of Voluntary Act\n\n${PARENT_TEXT}`,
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
    },
  }
}

function statuteChild(): Chunk {
  const text = 'A person commits an offense only if he voluntarily engages in a voluntary act.'
  return {
    id: 'stat-2.01#c0',
    documentId: 'stat-2.01',
    parentId: 'stat-2.01#p0',
    level: 'child',
    corpusType: 'statute',
    text,
    span: { start: 30, end: 30 + text.length },
    contextSummary: 'Tex. Penal Code Sec. 2.01',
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
    },
  }
}

function caselawDistractor(): Chunk {
  const text = 'Ex parte Jones the judgment of the court of appeals is affirmed on the contract claim.'
  return {
    id: 'jones',
    documentId: 'jones',
    parentId: null,
    level: 'parent',
    corpusType: 'caselaw',
    text,
    span: { start: 0, end: text.length },
    contextSummary: 'Ex parte Jones',
    contextualText: text,
    metadata: {
      corpusType: 'caselaw',
      jurisdiction: 'us-tx',
      documentId: 'jones',
      documentTitle: 'Ex parte Jones',
      versionTag: 'cl-2025-06-30',
      effectiveDate: null,
      citations: ['607 S.W.3d 790'],
      anchorLabel: 'Ex parte Jones',
      court: 'texcrimapp',
    },
  }
}

async function* stream(chunks: Chunk[]): AsyncGenerator<Chunk> {
  for (const c of chunks) yield c
}

describe('SearchOrchestrator (real LanceDB, offline, end-to-end)', () => {
  let indexRoot: string

  beforeEach(async () => {
    indexRoot = await mkdtemp(join(tmpdir(), 'orchestrator-'))
    await buildCorpusIndex({
      indexRoot,
      ingestRunId: 'run-1',
      versionTag: 'tlc-2025-07-01',
      dim: KEYWORDS.length,
      chunks: stream([statuteParent(), statuteChild(), caselawDistractor()]),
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

  function orchestrator(): SearchOrchestrator {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })
    return new SearchOrchestrator({ retriever, lookup: retriever, corpusAsOfDate: () => retriever.asOfDate() })
  }

  it('ranks the Penal Code 2.01 chunks at the top for a citation query and expands the matched child to its full parent section', async () => {
    const { hits } = await orchestrator().search('Tex Penal Code 2.01 voluntary act', { limit: 5 })

    // The 2.01 statute chunks (child + parent) rank above the caselaw distractor.
    expect(hits[0].metadata.sectionNumber).toBe('2.01')

    // AC: the matched child carries its whole parent section as expansion context.
    const child = hits.find((h) => h.id === 'stat-2.01#c0')
    expect(child).toBeDefined()
    expect(child?.parent?.id).toBe('stat-2.01#p0')
    expect(child?.parent?.text).toBe(PARENT_TEXT)
    expect(child?.parent?.text).toContain('omission, or possession')
  })

  it('assigns the top hit a confidence of 1 and never emits a confidence above 1', async () => {
    const { hits } = await orchestrator().search('Tex Penal Code 2.01 voluntary act', { limit: 5 })

    expect(hits[0].confidence).toBe(1)
    expect(hits.every((h) => h.confidence >= 0 && h.confidence <= 1)).toBe(true)
  })

  it('returns a scope banner spanning the jurisdiction, courts, and corpus as-of date', async () => {
    const { scope } = await orchestrator().search('judgment affirmed voluntary act', { limit: 5 })

    expect(scope.jurisdictions).toContain('us-tx')
    expect(scope.courts).toContain('texcrimapp')
    expect(scope.asOfDate).toBeTruthy()
  })

  it('leaves the reranker disabled by default (AR-001): hybrid RRF order is preserved', async () => {
    const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })
    const rawTopId = (await retriever.search('Tex Penal Code 2.01 voluntary act', { limit: 5 }))[0].id

    const { hits } = await orchestrator().search('Tex Penal Code 2.01 voluntary act', { limit: 5 })

    expect(hits[0].id).toBe(rawTopId)
  })
})
