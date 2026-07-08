// Public surface of the integrity-reconciliation module (TASK-011): a pre-swap
// gate that runs a caselaw per-court count check and a statute sample diff,
// persists an audit report, and lets the corpus index builder abort the pointer
// flip on failure so the previous corpus stays live.

export { checkCourtCounts, DEFAULT_COUNT_CHECK_CONFIG } from './countCheck'
export type { CountCheckConfig } from './countCheck'
export { diffStatuteSamples } from './statuteSampleDiff'
export type {
  LocalSampleLookup,
  LocalSection,
  RefetchSample,
  RemoteSection,
  SectionContent,
  StatuteSample,
} from './statuteSampleDiff'
export { createReconcileGate, ReconciliationAbortedError, RECONCILIATION_DIR } from './reconcile'
export type { ReconcileGate, ReconcileGateContext, ReconcileGateOptions } from './reconcile'
export { createLiveRefetch } from './liveRefetch'
export { STATUTE_RECONCILE_SAMPLES } from './samples'
export type {
  CountCheckResult,
  PerCourtDelta,
  ReconciliationReport,
  SampleDiffResult,
  SampleDiffStatus,
  SampleSectionDiff,
  Verdict,
} from './report'
