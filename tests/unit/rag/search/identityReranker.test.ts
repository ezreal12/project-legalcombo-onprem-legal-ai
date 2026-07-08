import { describe, expect, it } from 'vitest'
import type { RetrievalHit } from '../../../../src/shared/rag/retrieval'
import { identityReranker } from '../../../../src/main/rag/search/identityReranker'

function hit(id: string, score: number): RetrievalHit {
  return {
    id,
    score,
    text: id,
    metadata: {
      corpusType: 'statute',
      jurisdiction: 'us-tx',
      documentId: 'doc',
      documentTitle: 'Doc',
      versionTag: 'v1',
      effectiveDate: null,
      citations: [],
      anchorLabel: id,
    },
    parentId: null,
    level: 'child',
  }
}

describe('identityReranker (AR-001: bge-reranker disabled by default)', () => {
  it('returns the hits unchanged, preserving order', async () => {
    const hits = [hit('a', 3), hit('b', 2), hit('c', 1)]
    const result = await identityReranker.rerank('any query', hits)
    expect(result).toEqual(hits)
  })

  it('does not reorder even when input is not sorted by score', async () => {
    const hits = [hit('low', 1), hit('high', 9)]
    const result = await identityReranker.rerank('q', hits)
    expect(result.map((h) => h.id)).toEqual(['low', 'high'])
  })
})
