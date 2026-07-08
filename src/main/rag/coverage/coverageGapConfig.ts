// Pure, fs/electron-free config logic for the coverage-gap detector's tunable
// threshold. Mirrors `src/shared/disclaimerConfig.ts`: parse + validate +
// conservative default, so the fs store on top stays a thin shell and the
// parsing is directly unit-testable.

import type { CoverageGapConfig } from '../../../shared/rag/coverageGap'

/** Config filename, stored inside the app's userData directory. */
export const COVERAGE_GAP_CONFIG_FILENAME = 'coverageGap.json'

/**
 * Conservative default threshold (provisional, DR-007). Chosen mid-range so an
 * absent or corrupt config errs toward flagging gaps rather than presenting
 * ungrounded answers. Calibrated later by the DR-007 tuning task.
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
