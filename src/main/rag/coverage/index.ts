// Public surface of the coverage-gap module (TASK-014): the honesty gate that
// downgrades low-confidence / unverifiable answers to an explicit "not found in
// this corpus" response with alternative-resource guidance (DR-007). TASK-016
// wires the detector + config store and forwards the decision event to M4.

export { detectCoverageGap } from './detectCoverageGap'
export { buildCoverageGapResponse } from './coverageGapResponse'
export { readCoverageGapConfig } from './coverageGapConfigStore'
export {
  COVERAGE_GAP_CONFIG_FILENAME,
  DEFAULT_COVERAGE_GAP_CONFIG,
  coverageGapConfigPath,
  parseCoverageGapConfig,
} from './coverageGapConfig'
export type {
  AlternativeResource,
  CoverageGapConfig,
  CoverageGapDecisionInput,
  CoverageGapEvent,
  CoverageGapListener,
  CoverageGapReason,
  CoverageGapResponse,
  CoverageGapResult,
} from '../../../shared/rag/coverageGap'
