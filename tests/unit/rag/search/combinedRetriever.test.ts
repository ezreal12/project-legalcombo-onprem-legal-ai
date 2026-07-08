import { describe, it, expect, vi } from 'vitest'
import { combinedRetriever } from '../../../../src/main/rag/search/combinedRetriever'
import type { RetrievalHit, Retriever } from '../../../../src/shared/rag/retrieval'
import type { HitLookup } from '../../../../src/shared/rag/search'

function corpusHit(id: string, score: number): RetrievalHit {
  return {
    id,
    score,
    text: `text ${id}`,
    parentId: null,
    level: 'parent',
    metadata: {
      corpusType: 'caselaw',
      jurisdiction: 'us-tx',
      documentId: id,
      documentTitle: id,
      versionTag: 'cl-2025',
      effectiveDate: null,
      citations: [],
      anchorLabel: id,
    },
  }
}

function matterHit(id: string, score: number): RetrievalHit {
  return { ...corpusHit(id, score), metadata: { ...corpusHit(id, score).metadata, corpusType: 'matter' } }
}

/** A fixed-list retriever + lookup fake. */
function fakeRetriever(hits: RetrievalHit[]): Retriever & HitLookup {
  return {
    search: vi.fn().mockResolvedValue(hits),
    fetchByIds: vi.fn(async (ids: string[]) => hits.filter((h) => ids.includes(h.id))),
  }
}

describe('combinedRetriever (corpus + optional matter fan-out, RRF-fused)', () => {
  it('returns corpus hits only and never touches a matter store when no matter is selected', async () => {
    const corpus = fakeRetriever([corpusHit('c0', 10), corpusHit('c1', 5)])
    const retriever = combinedRetriever({ corpus })

    const hits = await retriever.search('q')

    expect(hits.map((h) => h.id)).toEqual(['c0', 'c1'])
    expect(hits.every((h) => h.metadata.corpusType !== 'matter')).toBe(true)
  })

  it('fuses matter hits into the result when a matter retriever is supplied', async () => {
    const corpus = fakeRetriever([corpusHit('c0', 10)])
    const matter = fakeRetriever([matterHit('matter:A:d0:0', 0.4)])
    const retriever = combinedRetriever({ corpus, matter })

    const hits = await retriever.search('q')

    expect(hits.map((h) => h.id)).toContain('matter:A:d0:0')
    expect(hits.some((h) => h.metadata.corpusType === 'matter')).toBe(true)
  })

  it('fuses by RANK, not raw score magnitude: a top-ranked matter hit outranks a lower-ranked corpus hit with a far larger raw score', async () => {
    // Corpus scores are big fused RRF-ish numbers; matter scores are tiny
    // 1/(1+distance) values. A magnitude-based merge would bury the matter hit
    // under c1; a rank-based merge places the rank-0 matter hit above rank-1 c1.
    const corpus = fakeRetriever([corpusHit('c0', 100), corpusHit('c1', 50)])
    const matter = fakeRetriever([matterHit('m0', 0.5)])
    const retriever = combinedRetriever({ corpus, matter })

    const hits = await retriever.search('q')
    const order = hits.map((h) => h.id)

    expect(order.indexOf('m0')).toBeLessThan(order.indexOf('c1'))
  })

  it('trims the fused result to the requested limit', async () => {
    const corpus = fakeRetriever([corpusHit('c0', 10), corpusHit('c1', 8), corpusHit('c2', 6)])
    const matter = fakeRetriever([matterHit('m0', 0.9), matterHit('m1', 0.4)])
    const retriever = combinedRetriever({ corpus, matter })

    const hits = await retriever.search('q', { limit: 2 })

    expect(hits).toHaveLength(2)
  })

  it('delegates fetchByIds to the corpus lookup only (matter hits are parent-level, never expanded)', async () => {
    const corpus = fakeRetriever([corpusHit('c0', 10)])
    const matter = fakeRetriever([matterHit('m0', 0.5)])
    const retriever = combinedRetriever({ corpus, matter })

    const parents = await retriever.fetchByIds(['c0'])

    expect(parents.map((h) => h.id)).toEqual(['c0'])
    expect(matter.fetchByIds).not.toHaveBeenCalled()
  })
})
