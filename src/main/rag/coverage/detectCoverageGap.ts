// The dual-signal coverage-gap decision (DR-007 "이중 방어"). Combines TASK-013's
// normalized retrieval confidence with TASK-015's citation-verification result
// via independent OR-ed defenses: any one tripping downgrades the answer to an
// honest gap response instead of an ungrounded guess.
//
// Design note (carried from TASK-013): the confidence signal is max-normalized,
// so the top hit is always 1.0 unless retrieval is empty/zero. Until DR-007
// calibrates an absolute confidence, `low-confidence` effectively self-trips
// only on empty retrieval; citation-verification is the load-bearing second
// defense. The threshold is kept a live-tunable config knob for that future
// calibration, per the acceptance criteria (no hardcoded constant).

import type {
  CoverageGapConfig,
  CoverageGapDecisionInput,
  CoverageGapListener,
  CoverageGapReason,
  CoverageGapResult,
} from '../../../shared/rag/coverageGap'
import { buildCoverageGapResponse } from './coverageGapResponse'

/**
 * Decide whether a search result is a coverage gap.
 *
 * @param input   Retrieval + citation-verification evidence.
 * @param config  Live-read config carrying the tunable confidence threshold.
 * @param onDecision Optional callback fired once per call with the decision
 *   event, so TASK-016 can forward `coverage_gap` to the M4 audit log.
 */
export function detectCoverageGap(
  input: CoverageGapDecisionInput,
  config: CoverageGapConfig,
  onDecision?: CoverageGapListener,
): CoverageGapResult {
  const reasons: CoverageGapReason[] = []

  if (input.hitCount === 0) {
    // Empty retrieval — the confidence check is not meaningful, so it stands alone.
    reasons.push('no-hits')
  } else if (input.topConfidence < config.confidenceThreshold) {
    reasons.push('low-confidence')
  }

  if (input.citationVerification?.coverageGap === true) {
    reasons.push('all-citations-unverified')
  }

  const coverageGap = reasons.length > 0
  const result: CoverageGapResult = {
    coverageGap,
    reasons,
    response: coverageGap ? buildCoverageGapResponse() : null,
  }

  onDecision?.({ coverageGap, reasons })
  return result
}
