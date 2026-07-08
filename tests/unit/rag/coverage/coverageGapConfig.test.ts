import { describe, it, expect } from 'vitest'
import {
  COVERAGE_GAP_CONFIG_FILENAME,
  DEFAULT_COVERAGE_GAP_CONFIG,
  coverageGapConfigPath,
  parseCoverageGapConfig,
} from '../../../../src/main/rag/coverage/coverageGapConfig'

describe('coverageGapConfigPath', () => {
  it('joins the userData dir with the canonical filename', () => {
    expect(coverageGapConfigPath('/data/userData')).toBe(
      `/data/userData/${COVERAGE_GAP_CONFIG_FILENAME}`,
    )
  })
})

describe('parseCoverageGapConfig', () => {
  it('returns the conservative default when the file is missing (null)', () => {
    expect(parseCoverageGapConfig(null)).toEqual(DEFAULT_COVERAGE_GAP_CONFIG)
  })

  it('returns the default when the JSON is malformed', () => {
    expect(parseCoverageGapConfig('{not json')).toEqual(DEFAULT_COVERAGE_GAP_CONFIG)
  })

  it('returns the default when confidenceThreshold is missing', () => {
    expect(parseCoverageGapConfig(JSON.stringify({}))).toEqual(DEFAULT_COVERAGE_GAP_CONFIG)
  })

  it('returns the default when confidenceThreshold is not a number', () => {
    expect(
      parseCoverageGapConfig(JSON.stringify({ confidenceThreshold: 'high' })),
    ).toEqual(DEFAULT_COVERAGE_GAP_CONFIG)
  })

  it('returns the default when confidenceThreshold is out of the [0,1] range', () => {
    expect(parseCoverageGapConfig(JSON.stringify({ confidenceThreshold: 1.5 }))).toEqual(
      DEFAULT_COVERAGE_GAP_CONFIG,
    )
    expect(parseCoverageGapConfig(JSON.stringify({ confidenceThreshold: -0.1 }))).toEqual(
      DEFAULT_COVERAGE_GAP_CONFIG,
    )
  })

  it('returns the default when confidenceThreshold is NaN', () => {
    expect(
      parseCoverageGapConfig(JSON.stringify({ confidenceThreshold: Number.NaN })),
    ).toEqual(DEFAULT_COVERAGE_GAP_CONFIG)
  })

  it('accepts a valid in-range confidenceThreshold', () => {
    expect(parseCoverageGapConfig(JSON.stringify({ confidenceThreshold: 0.42 }))).toEqual({
      confidenceThreshold: 0.42,
    })
  })

  it('accepts the boundary values 0 and 1', () => {
    expect(parseCoverageGapConfig(JSON.stringify({ confidenceThreshold: 0 }))).toEqual({
      confidenceThreshold: 0,
    })
    expect(parseCoverageGapConfig(JSON.stringify({ confidenceThreshold: 1 }))).toEqual({
      confidenceThreshold: 1,
    })
  })

  it('has a conservative default in the (0,1) range', () => {
    expect(DEFAULT_COVERAGE_GAP_CONFIG.confidenceThreshold).toBeGreaterThan(0)
    expect(DEFAULT_COVERAGE_GAP_CONFIG.confidenceThreshold).toBeLessThan(1)
  })

  it('returns a fresh object on each fallback call, never the shared default reference', () => {
    const first = parseCoverageGapConfig(null)
    const second = parseCoverageGapConfig(null)
    expect(first).not.toBe(second)
    expect(first).not.toBe(DEFAULT_COVERAGE_GAP_CONFIG)
  })

  it('does not let a caller mutating one fallback result corrupt subsequent calls', () => {
    const conservativeDefaultThreshold = 0.6
    const first = parseCoverageGapConfig('{not json')
    // Simulates a caller bypassing the readonly type guard (e.g. via `as any` or
    // plain JS) to prove the runtime object itself is not the shared default.
    ;(first as { confidenceThreshold: number }).confidenceThreshold = 0.01

    const second = parseCoverageGapConfig(null)

    expect(second.confidenceThreshold).toBe(conservativeDefaultThreshold)
  })
})
