// Shared types for the integrity-reconciliation pipeline (TASK-011). The gate
// runs two independent checks — a caselaw per-court count sanity check and a
// statute sample diff against the official source — and composes their verdicts
// into a single persisted ReconciliationReport. These are pure data shapes with
// zero IO so both the checks and the report writer stay unit-testable offline.

import type { PerCourtCounts } from '../../ingestion/common/versioning'

export type Verdict = 'pass' | 'fail'

// One court's opinion-count movement between the previous and current snapshot.
// `ratio` is null when it cannot be computed (a brand-new court, or a previous
// count of zero) — such courts never contribute a failure.
export interface PerCourtDelta {
  court: string
  previousOpinions: number
  currentOpinions: number
  ratio: number | null
}

export interface CountCheckResult {
  verdict: Verdict
  deltas: PerCourtDelta[]
  failures: string[]
  // True when there was no previous snapshot to compare against; the check is
  // vacuously a pass (nothing to reconcile against on a first-ever build).
  skipped: boolean
}

export type SampleDiffStatus = 'match' | 'missing-local' | 'text-mismatch' | 'refetch-error'

export interface SampleSectionDiff {
  code: string
  sectionNumber: string
  status: SampleDiffStatus
  detail?: string
}

export interface SampleDiffResult {
  verdict: Verdict
  diffs: SampleSectionDiff[]
  failures: string[]
}

export interface ReconciliationReport {
  ingestRunId: string
  versionTag: string
  checkedAt: string
  verdict: Verdict
  caselaw: CountCheckResult
  statute: SampleDiffResult
  // The current run's per-court counts, carried forward so the NEXT run reads
  // this report as its baseline without depending on retained caselaw
  // manifests. Closes the count-check loop across quarterly re-runs.
  caselawCounts: PerCourtCounts
}
