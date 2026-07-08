// Pure, fs/electron-free config logic for the coverage-gap detector's tunable
// threshold. Mirrors `src/shared/disclaimerConfig.ts`: parse + validate +
// conservative default, so the fs store on top stays a thin shell and the
// parsing is directly unit-testable.

import type { CoverageGapConfig } from '../../../shared/rag/coverageGap'

/** Config filename, stored inside the app's userData directory. */
export const COVERAGE_GAP_CONFIG_FILENAME = 'coverageGap.json'

/**
 * Conservative default threshold (calibrated per OQ-003, DR-007). Chosen
 * mid-range so an absent or corrupt config errs toward flagging gaps rather
 * than presenting ungrounded answers.
 *
 * TASK-029 calibration outcome: sweeping this threshold over [0,1] against the
 * labeled Texas QA set produces a FLAT curve — retrieval confidence is
 * max-normalized (TASK-013), so any non-empty result's top hit is ~1.0 and the
 * low-confidence defense never trips for populated hits at any threshold in
 * [0,1]. There is therefore no empirical basis to move off this conservative
 * default; citation verification (TASK-015) is the load-bearing defense for
 * non-empty off-topic queries. Measured citation hallucination rate on that
 * set: 0. See specs/architecture/12-open-questions.md OQ-003 and the harness
 * at tests/unit/rag/coverage/calibration/.
 */
export const DEFAULT_COVERAGE_GAP_CONFIG: CoverageGapConfig = { confidenceThreshold: 0.6 }

/** Absolute path to the coverage-gap config file for a given userData directory. */
export function coverageGapConfigPath(userDataDir: string): string {
  return `${userDataDir}/${COVERAGE_GAP_CONFIG_FILENAME}`
}

/**
 * Parse persisted config into a `CoverageGapConfig`. Missing (null), malformed,
 * or out-of-range input falls back to the conservative default (fail-safe) so a
 * corrupt file can never disable the honesty gate.
 */
export function parseCoverageGapConfig(raw: string | null): CoverageGapConfig {
  if (raw === null) return { ...DEFAULT_COVERAGE_GAP_CONFIG }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ...DEFAULT_COVERAGE_GAP_CONFIG }
  }

  if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULT_COVERAGE_GAP_CONFIG }

  const threshold = (parsed as Record<string, unknown>)['confidenceThreshold']
  if (typeof threshold !== 'number' || !Number.isFinite(threshold)) {
    return { ...DEFAULT_COVERAGE_GAP_CONFIG }
  }
  if (threshold < 0 || threshold > 1) return { ...DEFAULT_COVERAGE_GAP_CONFIG }

  return { confidenceThreshold: threshold }
}
