import { describe, expect, it, vi } from 'vitest'
import type { ChunkLevel } from '../../../../src/shared/rag/chunk'
import type { HybridSearchOptions, RetrievalHit, Retriever } from '../../../../src/shared/rag/retrieval'
import type { HitLookup, Reranker } from '../../../../src/shared/rag/search'
import { SearchOrchestrator } from '../../../../src/main/rag/search/searchOrchestrator'

function hit(id: string, score: number, level: ChunkLevel, parentId: string | null, over: Partial<RetrievalHit['metadata']> = {}): RetrievalHit {
  return {
    id,
    score,
    text: `text ${id}`,
    metadata: {
      corpusType: level === 'child' ? 'statute' : 'caselaw',
      jurisdiction: 'us-tx',
      documentId: 'doc',
      documentTitle: 'Doc',
      versionTag: 'v1',
      effectiveDate: null,
      citations: [],
      anchorLabel: id,
      ...over,
    },
    parentId,
    level,
  }
}

function fakeRetriever(hits: RetrievalHit[]): Retriever {
  return { search: vi.fn(async (_q: string, _o?: HybridSearchOptions) => hits) }
}

function fakeLookup(parents: RetrievalHit[]): HitLookup {
  const byId = new Map(parents.map((p) => [p.id, p]))
  return { fetchByIds: vi.fn(async (ids: string[]) => ids.map((id) => byId.get(id)).filter((h): h is RetrievalHit => h != null)) }
}

describe('SearchOrchestrator', () => {
  it('expands matched children with their parent sections', async () => {
    const parent = hit('p0', 0, 'parent', null)
    const orchestrator = new SearchOrchestrator({
      retriever: fakeRetriever([hit('c0', 10, 'child', 'p0')]),
      lookup: fakeLookup([parent]),
    })

    const { hits } = await orchestrator.search('q')

    expect(hits[0].id).toBe('c0')
    expect(hits[0].parent).toEqual(parent)
  })

  it('attaches max-normalized display confidences (top = 1)', async () => {
    const orchestrator = new SearchOrchestrator({
      retriever: fakeRetriever([hit('a', 8, 'parent', null), hit('b', 4, 'parent', null)]),
      lookup: fakeLookup([]),
    })

    const { hits } = await orchestrator.search('q')

    expect(hits.map((h) => h.confidence)).toEqual([1, 0.5])
  })

  it('extracts a scope banner with distinct jurisdictions, courts, and the corpus as-of date', async () => {
    const orchestrator = new SearchOrchestrator({
      retriever: fakeRetriever([
        hit('a', 5, 'parent', null, { jurisdiction: 'us-tx', court: 'texcrimapp' }),
        hit('b', 3, 'parent', null, { jurisdiction: 'us-tx', court: 'texapp' }),
      ]),
      lookup: fakeLookup([]),
      corpusAsOfDate: async () => '2025-07-01',
    })

    const { scope } = await orchestrator.search('q')

    expect(scope).toEqual({ jurisdictions: ['us-tx'], courts: ['texcrimapp', 'texapp'], asOfDate: '2025-07-01' })
  })

  it('runs the reranker between retrieval and expansion, and honors its reordering', async () => {
    const calls: string[] = []
    const retriever: Retriever = {
      search: vi.fn(async () => {
        calls.push('search')
        return [hit('a', 1, 'child', 'pa'), hit('b', 2, 'child', 'pb')]
      }),
    }
    const lookup: HitLookup = { fetchByIds: vi.fn(async () => (calls.push('fetchByIds'), [])) }
    const reranker: Reranker = {
      rerank: vi.fn(async (_q, hits) => {
        calls.push('rerank')
        return [...hits].reverse()
      }),
    }
    const orchestrator = new SearchOrchestrator({ retriever, lookup, reranker })

    const { hits } = await orchestrator.search('q')

    expect(calls).toEqual(['search', 'rerank', 'fetchByIds'])
    expect(hits.map((h) => h.id)).toEqual(['b', 'a'])
  })

  it('defaults to the identity reranker (AR-001: disabled) when none is provided', async () => {
    const orchestrator = new SearchOrchestrator({
      retriever: fakeRetriever([hit('a', 1, 'parent', null), hit('b', 2, 'parent', null)]),
      lookup: fakeLookup([]),
    })

    const { hits } = await orchestrator.search('q')

    expect(hits.map((h) => h.id)).toEqual(['a', 'b'])
  })

  it('defaults the as-of date to null when no provider is given', async () => {
    const orchestrator = new SearchOrchestrator({
      retriever: fakeRetriever([hit('a', 1, 'parent', null)]),
      lookup: fakeLookup([]),
    })

    const { scope } = await orchestrator.search('q')

    expect(scope.asOfDate).toBeNull()
  })

  it('passes search options (limit) through to the underlying retriever', async () => {
    const retriever = fakeRetriever([hit('a', 1, 'parent', null)])
    const orchestrator = new SearchOrchestrator({ retriever, lookup: fakeLookup([]) })

    await orchestrator.search('q', { limit: 7 })

    expect(retriever.search).toHaveBeenCalledWith('q', { limit: 7 })
  })
})
