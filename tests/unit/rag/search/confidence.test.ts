import { describe, expect, it } from 'vitest'
import { maxNormalizeConfidence } from '../../../../src/main/rag/search/confidence'

describe('maxNormalizeConfidence', () => {
  it('maps the top score to 1 and scales the rest by ratio to it', () => {
    expect(maxNormalizeConfidence([10, 5, 2.5])).toEqual([1, 0.5, 0.25])
  })

  it('returns an empty array for no scores', () => {
    expect(maxNormalizeConfidence([])).toEqual([])
  })

  it('gives every hit confidence 1 when all scores are equal', () => {
    expect(maxNormalizeConfidence([3, 3, 3])).toEqual([1, 1, 1])
  })

  it('returns all zeros when the maximum score is non-positive (guard; RRF scores are positive in practice)', () => {
    expect(maxNormalizeConfidence([0, 0])).toEqual([0, 0])
    expect(maxNormalizeConfidence([-1, -2])).toEqual([0, 0])
  })

  it('clamps a negative score up to 0 rather than emitting a negative confidence', () => {
    expect(maxNormalizeConfidence([4, -2])).toEqual([1, 0])
  })
})
