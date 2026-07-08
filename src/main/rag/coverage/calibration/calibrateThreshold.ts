// Pure threshold-calibration sweep for the coverage-gap confidence knob
// (DR-007 / OQ-003). Given labeled observations — the retrieval + citation
// evidence each QA query produced, plus its ground-truth "should this be a
// gap?" label — it sweeps candidate confidence thresholds over [0,1] and,
// for each, computes the confusion matrix of the detector's decision against
// the labels. It then recommends a threshold and, crucially, reports whether
// the confidence axis discriminates at all.
//
// The load-bearing finding (DR-007 Implementation note): TASK-013 normalizes
// retrieval confidence per query, so any non-empty result's top hit is ~1.0.
// `topConfidence < threshold` therefore never trips for non-empty hits at any
// threshold in [0,1] — the sweep is FLAT. When flat, there is no empirical
// basis to move off the conservative default, so calibration keeps it and
// records citation verification as the real second defense. This module makes
// that flatness measurable rather than asserted.
//
// PURE — no I/O, no LLM, no electron. Directly unit-testable.

/** One labeled QA query's observed evidence + ground-truth gap label. */
export interface CalibrationObservation {
  id: string
  /** Retrieved hit count after orchestration (0 ⇒ empty retrieval). */
  hitCount: number
  /** Top hit's normalized confidence [0,1] (TASK-013). */
  topConfidence: number
  /** Whether citation verification flagged every citation as fabricated. */
  citationCoverageGap: boolean
  /** Ground truth: should this query be answered as a coverage gap? */
  expectedCoverageGap: boolean
}

/** Confusion matrix of the detector's decision vs. labels at one threshold. */
export interface ThresholdPoint {
  threshold: number
  /** Correctly flagged gaps. */
  truePositives: number
  /** Answerable queries wrongly flagged as gaps (over-refusal). */
  falsePositives: number
  /** Correctly answered queries. */
  trueNegatives: number
  /** Gaps NOT flagged — the dangerous case (an ungrounded/hallucinated answer). */
  falseNegatives: number
}

export interface CalibrationReport {
  /** The full sweep, one point per candidate threshold. */
  sweep: ThresholdPoint[]
  /** The threshold to adopt (see rationale). */
  recommendedThreshold: number
  /** True when varying the threshold changes no classification across the sweep. */
  flatConfidenceCurve: boolean
  /** True when the recommended threshold yields zero false negatives. */
  hallucinationSafe: boolean
  /** Human-readable justification, transcribed into OQ-003. */
  rationale: string
}

export interface CalibrateOptions {
  /** Conservative default kept when the curve is flat or unsafe (DEFAULT_COVERAGE_GAP_CONFIG). */
  fallbackThreshold: number
  /** Sweep granularity over [0,1]. Defaults to 0.05. */
  step?: number
}

/**
 * Predict whether the detector would flag a gap for one observation at a
 * candidate confidence threshold. Mirrors `detectCoverageGap`'s OR-ed defenses
 * exactly: empty retrieval, low confidence, or all-citations-unverified.
 */
function predictsGap(o: CalibrationObservation, threshold: number): boolean {
  const noHits = o.hitCount === 0
  const lowConfidence = o.hitCount > 0 && o.topConfidence < threshold
  return noHits || lowConfidence || o.citationCoverageGap
}

/** Build the candidate thresholds over [0,1], rounded to kill float drift. */
function sweepThresholds(step: number): number[] {
  const decimals = decimalPlaces(step)
  const count = Math.round(1 / step)
  const thresholds: number[] = []
  for (let i = 0; i <= count; i++) {
    thresholds.push(Number((i * step).toFixed(decimals)))
  }
  return thresholds
}

function decimalPlaces(step: number): number {
  const text = step.toString()
  const dot = text.indexOf('.')
  return dot === -1 ? 0 : text.length - dot - 1
}

function confusionAt(observations: CalibrationObservation[], threshold: number): ThresholdPoint {
  const point: ThresholdPoint = {
    threshold,
    truePositives: 0,
    falsePositives: 0,
    trueNegatives: 0,
    falseNegatives: 0,
  }
  for (const o of observations) {
    const predicted = predictsGap(o, threshold)
    if (o.expectedCoverageGap && predicted) point.truePositives += 1
    else if (!o.expectedCoverageGap && predicted) point.falsePositives += 1
    else if (!o.expectedCoverageGap && !predicted) point.trueNegatives += 1
    else point.falseNegatives += 1
  }
  return point
}

/**
 * Calibrate the coverage-gap confidence threshold against labeled observations.
 *
 * Recommendation policy:
 * - FLAT curve (no point's confusion matrix differs) → keep `fallbackThreshold`;
 *   moving it would be fabricating precision the data does not support.
 * - Otherwise → the most conservative (highest) threshold that has zero false
 *   negatives and the minimum achievable false positives. Highest-wins ties
 *   because an honesty gate should err toward flagging gaps.
 * - If no threshold avoids a false negative, fall back and mark unsafe.
 */
export function calibrateThreshold(
  observations: CalibrationObservation[],
  options: CalibrateOptions,
): CalibrationReport {
  const step = options.step ?? 0.05
  const sweep = sweepThresholds(step).map((t) => confusionAt(observations, t))

  const first = sweep[0]
  const flatConfidenceCurve = sweep.every(
    (p) =>
      p.truePositives === first.truePositives &&
      p.falsePositives === first.falsePositives &&
      p.trueNegatives === first.trueNegatives &&
      p.falseNegatives === first.falseNegatives,
  )

  const safe = sweep.filter((p) => p.falseNegatives === 0)

  let recommendedThreshold: number
  let hallucinationSafe: boolean
  let rationale: string
  if (safe.length === 0) {
    // No swept threshold — including whichever one fallbackThreshold happens
    // to coincide with, if any — eliminates false negatives. The fallback is
    // therefore unsafe by definition, regardless of whether it exactly
    // matches a step in `sweep`.
    recommendedThreshold = options.fallbackThreshold
    hallucinationSafe = false
    rationale =
      'No candidate threshold eliminates false negatives on the labeled set: ' +
      'some gaps are unreachable by the confidence signal alone. Keeping the ' +
      'conservative default and relying on the other defenses (citation ' +
      'verification, empty-retrieval). See DR-007 / OQ-003.'
  } else if (flatConfidenceCurve) {
    recommendedThreshold = options.fallbackThreshold
    hallucinationSafe = true
    rationale =
      'Flat confidence curve: the threshold changes no classification across ' +
      '[0,1]. Retrieval confidence is max-normalized (TASK-013), so non-empty ' +
      'hits are ~1.0 and never trip the low-confidence defense. No empirical ' +
      'basis to move off the conservative default; citation verification is the ' +
      'load-bearing defense (DR-007 / OQ-003).'
  } else {
    const minFalsePositives = Math.min(...safe.map((p) => p.falsePositives))
    const best = safe
      .filter((p) => p.falsePositives === minFalsePositives)
      .reduce((a, b) => (b.threshold > a.threshold ? b : a))
    recommendedThreshold = best.threshold
    // `best` is drawn from `safe`, i.e. falseNegatives === 0 by construction —
    // no need to re-find it in `sweep` to know it's safe.
    hallucinationSafe = true
    rationale =
      `Selected the most conservative threshold (${best.threshold}) with zero ` +
      `false negatives and the minimum ${minFalsePositives} false positive(s) on ` +
      'the labeled set.'
  }

  return { sweep, recommendedThreshold, flatConfidenceCurve, hallucinationSafe, rationale }
}
