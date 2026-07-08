import { describe, it, expect } from 'vitest'
import { computePercent, estimateEta } from '../../../src/shared/corpus/progress'

describe('computePercent', () => {
  it('returns a rounded 0-100 percentage of received over total', () => {
    expect(computePercent(50, 200)).toBe(25)
    expect(computePercent(1, 3)).toBe(33)
  })

  it('returns 0 when the total is unknown (null) or non-positive', () => {
    expect(computePercent(100, null)).toBe(0)
    expect(computePercent(100, 0)).toBe(0)
    expect(computePercent(100, -5)).toBe(0)
  })

  it('clamps to 100 when received exceeds total (over-read on resume)', () => {
    expect(computePercent(250, 200)).toBe(100)
  })

  it('is 0 at the start of a download', () => {
    expect(computePercent(0, 1000)).toBe(0)
  })
})

describe('estimateEta', () => {
  it('estimates remaining seconds from observed throughput', () => {
    // 500 of 1000 bytes in 1000ms -> 0.5 B/ms -> 500 remaining / 0.5 = 1000ms -> 1s
    expect(estimateEta(500, 1000, 1000)).toBe(1)
  })

  it('returns null when the total is unknown', () => {
    expect(estimateEta(500, null, 1000)).toBeNull()
  })

  it('returns null before any measurable progress (no throughput yet)', () => {
    expect(estimateEta(0, 1000, 1000)).toBeNull()
    expect(estimateEta(500, 1000, 0)).toBeNull()
  })

  it('returns 0 once the download is complete', () => {
    expect(estimateEta(1000, 1000, 1000)).toBe(0)
  })
})
