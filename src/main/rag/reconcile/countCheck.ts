// Caselaw per-court count sanity check (TASK-011, AI #1). A parsing regression
// or a truncated CourtListener dump shows up as a sharp drop (or spike) in a
// court's opinion count relative to the previous good snapshot. This is PURE:
// counts in, verdict out, zero IO — the reconcile gate injects the fetched
// previous baseline and the current manifest's counts.

import type { PerCourtCounts } from '../../ingestion/common/versioning'
import type { CountCheckResult, PerCourtDelta } from './report'

export interface CountCheckConfig {
  // Acceptable band for current/previous opinion ratio. Outside [min, max] a
  // court is flagged. Defaults follow the README's flagged 90–130% band but are
  // configuration, not hardcoded constants.
  minRatio: number
  maxRatio: number
}

export const DEFAULT_COUNT_CHECK_CONFIG: CountCheckConfig = { minRatio: 0.9, maxRatio: 1.3 }

// Compares the current per-court opinion counts against the previous snapshot's.
// A court that vanished or collapsed to zero, or whose ratio falls outside the
// band, is a failure. A brand-new court (absent before) is recorded for audit
// but never fails the check — we can only detect regressions against a baseline.
export function checkCourtCounts(
  current: PerCourtCounts,
  previous: PerCourtCounts | null,
  config: CountCheckConfig,
): CountCheckResult {
  if (previous === null) {
    return { verdict: 'pass', deltas: [], failures: [], skipped: true }
  }

  const deltas: PerCourtDelta[] = []
  const failures: string[] = []

  for (const [court, prevCounts] of Object.entries(previous)) {
    const previousOpinions = prevCounts.opinions
    const currentOpinions = current[court]?.opinions ?? 0

    if (currentOpinions === 0 && previousOpinions > 0) {
      deltas.push({ court, previousOpinions, currentOpinions, ratio: 0 })
      failures.push(
        `court '${court}' dropped to 0 opinions (was ${previousOpinions}) — court missing or empty in the new snapshot`,
      )
      continue
    }

    // A previous count of zero gives no baseline to detect a drop against; record
    // the movement but do not flag it.
    if (previousOpinions === 0) {
      deltas.push({ court, previousOpinions, currentOpinions, ratio: null })
      continue
    }

    const ratio = currentOpinions / previousOpinions
    deltas.push({ court, previousOpinions, currentOpinions, ratio })
    if (ratio < config.minRatio || ratio > config.maxRatio) {
      failures.push(
        `court '${court}' opinion count moved outside the ` +
          `[${config.minRatio}, ${config.maxRatio}] band: ${previousOpinions} → ${currentOpinions} ` +
          `(ratio ${ratio.toFixed(2)})`,
      )
    }
  }

  // Brand-new courts, present now but absent from the baseline, are audit-only.
  for (const [court, curCounts] of Object.entries(current)) {
    if (previous[court] === undefined) {
      deltas.push({ court, previousOpinions: 0, currentOpinions: curCounts.opinions, ratio: null })
    }
  }

  return { verdict: failures.length === 0 ? 'pass' : 'fail', deltas, failures, skipped: false }
}
