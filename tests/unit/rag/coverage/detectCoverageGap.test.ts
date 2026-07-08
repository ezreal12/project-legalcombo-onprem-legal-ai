import { describe, it, expect, vi } from 'vitest'
import { detectCoverageGap } from '../../../../src/main/rag/coverage/detectCoverageGap'
import type {
  CoverageGapConfig,
  CoverageGapDecisionInput,
} from '../../../../src/shared/rag/coverageGap'

const config: CoverageGapConfig = { confidenceThreshold: 0.6 }

const input = (over: Partial<CoverageGapDecisionInput> = {}): CoverageGapDecisionInput => ({
  hitCount: 3,
  topConfidence: 0.9,
  ...over,
})

describe('detectCoverageGap', () => {
  it('passes cleanly when hits are confident and citations verify', () => {
    const result = detectCoverageGap(
      input({ citationVerification: { coverageGap: false } }),
      config,
    )
    expect(result.coverageGap).toBe(false)
    expect(result.reasons).toEqual([])
    expect(result.response).toBeNull()
  })

  it('flags a gap with reason "no-hits" when retrieval returned nothing', () => {
    const result = detectCoverageGap(input({ hitCount: 0, topConfidence: 0 }), config)
    expect(result.coverageGap).toBe(true)
    expect(result.reasons).toContain('no-hits')
  })

  it('does not also flag low-confidence when there are zero hits', () => {
    const result = detectCoverageGap(input({ hitCount: 0, topConfidence: 0 }), config)
    expect(result.reasons).toEqual(['no-hits'])
  })

  it('flags "low-confidence" when hits exist but top confidence is below threshold', () => {
    const result = detectCoverageGap(input({ hitCount: 2, topConfidence: 0.4 }), config)
    expect(result.coverageGap).toBe(true)
    expect(result.reasons).toEqual(['low-confidence'])
  })

  it('does not flag low-confidence exactly at the threshold (boundary is inclusive)', () => {
    const result = detectCoverageGap(input({ hitCount: 2, topConfidence: 0.6 }), config)
    expect(result.coverageGap).toBe(false)
    expect(result.reasons).toEqual([])
  })

  it('flags "all-citations-unverified" from the citation-verification signal', () => {
    const result = detectCoverageGap(
      input({ citationVerification: { coverageGap: true } }),
      config,
    )
    expect(result.coverageGap).toBe(true)
    expect(result.reasons).toEqual(['all-citations-unverified'])
  })

  it('treats a missing citation-verification signal as non-triggering', () => {
    const clean = detectCoverageGap(input({ citationVerification: null }), config)
    expect(clean.coverageGap).toBe(false)
    const undef = detectCoverageGap(input({ citationVerification: undefined }), config)
    expect(undef.coverageGap).toBe(false)
  })

  it('accumulates multiple independent reasons (OR-combined dual defense)', () => {
    const result = detectCoverageGap(
      input({ hitCount: 2, topConfidence: 0.1, citationVerification: { coverageGap: true } }),
      config,
    )
    expect(result.coverageGap).toBe(true)
    expect(result.reasons).toEqual(['low-confidence', 'all-citations-unverified'])
  })

  it('attaches the honest gap response (with alternative resources) when a gap fires', () => {
    const result = detectCoverageGap(input({ hitCount: 0, topConfidence: 0 }), config)
    expect(result.response).not.toBeNull()
    expect(result.response?.message).toContain('이 코퍼스에서 찾지 못함')
    expect(result.response?.alternativeResources.length).toBeGreaterThan(0)
  })

  it('respects the injected threshold rather than a hardcoded constant', () => {
    const strict: CoverageGapConfig = { confidenceThreshold: 0.95 }
    const result = detectCoverageGap(input({ hitCount: 2, topConfidence: 0.9 }), strict)
    expect(result.reasons).toEqual(['low-confidence'])
  })

  it('fires the onDecision callback once with the event on a gap', () => {
    const listener = vi.fn()
    detectCoverageGap(input({ hitCount: 0, topConfidence: 0 }), config, listener)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith({ coverageGap: true, reasons: ['no-hits'] })
  })

  it('fires the onDecision callback on a clean pass too (audit every decision)', () => {
    const listener = vi.fn()
    detectCoverageGap(input(), config, listener)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith({ coverageGap: false, reasons: [] })
  })
})
