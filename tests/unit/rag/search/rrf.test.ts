import { describe, it, expect } from 'vitest'
import { reciprocalRankFuse, RRF_K } from '../../../../src/main/rag/search/rrf'

describe('reciprocalRankFuse', () => {
  it('sums 1/(RRF_K+rank) contributions across every list an id appears in', () => {
    const listA = [{ id: 'x' }, { id: 'y' }]
    const listB = [{ id: 'y' }, { id: 'z' }]

    const fused = reciprocalRankFuse([listA, listB], (item) => item.id)
    const scoreById = new Map(fused.map((f) => [f.item.id, f.score]))

    expect(scoreById.get('x')).toBeCloseTo(1 / RRF_K)
    expect(scoreById.get('y')).toBeCloseTo(1 / RRF_K + 1 / (RRF_K + 1))
    expect(scoreById.get('z')).toBeCloseTo(1 / (RRF_K + 1))
  })

  it('deduplicates by id, keeping the first-seen item object', () => {
    const listA = [{ id: 'x', tag: 'first' }]
    const listB = [{ id: 'x', tag: 'second' }]

    const fused = reciprocalRankFuse([listA, listB], (item) => item.id)

    expect(fused).toHaveLength(1)
    expect(fused[0].item.tag).toBe('first')
  })

  it('supports a custom damping constant', () => {
    const listA = [{ id: 'x' }]

    const fused = reciprocalRankFuse([listA], (item) => item.id, 1)

    expect(fused[0].score).toBeCloseTo(1)
  })
})
