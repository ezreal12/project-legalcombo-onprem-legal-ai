import { describe, it, expect } from 'vitest'
import {
  calibrateThreshold,
  type CalibrationObservation,
} from '../../../../../src/main/rag/coverage/calibration/calibrateThreshold'
import { DEFAULT_COVERAGE_GAP_CONFIG } from '../../../../../src/main/rag/coverage/coverageGapConfig'

const FALLBACK = DEFAULT_COVERAGE_GAP_CONFIG.confidenceThreshold

const obs = (over: Partial<CalibrationObservation>): CalibrationObservation => ({
  id: 'obs',
  hitCount: 3,
  topConfidence: 1,
  citationCoverageGap: false,
  expectedCoverageGap: false,
  ...over,
})

describe('calibrateThreshold', () => {
  it('sweeps [0,1] inclusive at the given step, thresholds free of float drift', () => {
    const report = calibrateThreshold([obs({})], { fallbackThreshold: FALLBACK, step: 0.05 })

    expect(report.sweep[0].threshold).toBe(0)
    expect(report.sweep[report.sweep.length - 1].threshold).toBe(1)
    expect(report.sweep).toHaveLength(21)
    // No accumulated binary-float error (e.g. 0.35 stored as 0.3500000000000001).
    expect(report.sweep.map((p) => p.threshold)).toContain(0.35)
    expect(report.sweep.every((p) => Number.isFinite(p.threshold))).toBe(true)
  })

  it('computes the confusion matrix per threshold from the labels', () => {
    // One observation that is a true gap only via low confidence: below 0.5 it
    // is (correctly) predicted a gap; at/above its confidence it is not.
    const report = calibrateThreshold(
      [
        obs({ id: 'confident-clean', topConfidence: 0.9, expectedCoverageGap: false }),
        obs({ id: 'weak-gap', topConfidence: 0.3, expectedCoverageGap: true }),
      ],
      { fallbackThreshold: FALLBACK, step: 0.05 },
    )

    const at = (t: number) => report.sweep.find((p) => p.threshold === t)!
    // At 0.5: weak-gap (0.3<0.5) flagged → TP; confident-clean (0.9<0.5 false) → TN.
    expect(at(0.5)).toMatchObject({ truePositives: 1, trueNegatives: 1, falsePositives: 0, falseNegatives: 0 })
    // At 0.2: weak-gap (0.3<0.2 false) NOT flagged → a dangerous false negative.
    expect(at(0.2)).toMatchObject({ falseNegatives: 1, truePositives: 0 })
    // At 0.95: confident-clean (0.9<0.95) wrongly flagged → false positive.
    expect(at(0.95)).toMatchObject({ falsePositives: 1, trueNegatives: 0 })
  })

  it('reports a FLAT curve and keeps the conservative fallback when confidence never changes classification', () => {
    // Max-normalized real-index reality: non-empty hits are ~1.0, so the
    // confidence axis is inert; empty retrieval and citation gaps are the only
    // live signals — none of which move with the threshold.
    const report = calibrateThreshold(
      [
        obs({ id: 'clean', hitCount: 3, topConfidence: 1, expectedCoverageGap: false }),
        obs({ id: 'empty', hitCount: 0, topConfidence: 0, expectedCoverageGap: true }),
        obs({ id: 'cite-gap', hitCount: 3, topConfidence: 1, citationCoverageGap: true, expectedCoverageGap: true }),
      ],
      { fallbackThreshold: FALLBACK, step: 0.05 },
    )

    expect(report.flatConfidenceCurve).toBe(true)
    expect(report.recommendedThreshold).toBe(FALLBACK)
    expect(report.hallucinationSafe).toBe(true)
    expect(report.rationale).toMatch(/flat/i)
  })

  it('selects the most conservative zero-false-negative threshold when the curve is discriminating', () => {
    const report = calibrateThreshold(
      [
        obs({ id: 'confident-clean', topConfidence: 0.9, expectedCoverageGap: false }),
        obs({ id: 'weak-gap', topConfidence: 0.3, expectedCoverageGap: true }),
      ],
      { fallbackThreshold: FALLBACK, step: 0.05 },
    )

    expect(report.flatConfidenceCurve).toBe(false)
    // Safe (FN=0) needs t>0.3; zero false-positives needs t<=0.9. Most
    // conservative (highest) point that keeps both is 0.9.
    expect(report.recommendedThreshold).toBe(0.9)
    expect(report.hallucinationSafe).toBe(true)
  })

  it('flags hallucinationSafe=false when no threshold can avoid a false negative', () => {
    // A gap that no confidence threshold can catch: confident, non-empty, and
    // its citations verified — only a different signal could flag it.
    const report = calibrateThreshold(
      [obs({ id: 'unflaggable', hitCount: 3, topConfidence: 1, citationCoverageGap: false, expectedCoverageGap: true })],
      { fallbackThreshold: FALLBACK, step: 0.05 },
    )

    expect(report.hallucinationSafe).toBe(false)
    expect(report.recommendedThreshold).toBe(FALLBACK)
  })

  it('flags hallucinationSafe=false even when fallbackThreshold does not land on a swept step', () => {
    // Same "unflaggable" gap as above, but with a fallbackThreshold/step
    // combination where the fallback is never one of the swept candidates
    // (0.62 is not a multiple of the 0.1 step). Re-deriving hallucinationSafe
    // by re-finding the recommended point in `sweep` would silently miss and
    // default to "safe" here; the unsafe branch must report false regardless
    // of whether the fallback threshold happens to be a swept value.
    const report = calibrateThreshold(
      [obs({ id: 'unflaggable', hitCount: 3, topConfidence: 1, citationCoverageGap: false, expectedCoverageGap: true })],
      { fallbackThreshold: 0.62, step: 0.1 },
    )

    expect(report.recommendedThreshold).toBe(0.62)
    expect(report.sweep.some((p) => p.threshold === 0.62)).toBe(false)
    expect(report.hallucinationSafe).toBe(false)
  })
})
