// The reconciliation gate (TASK-011). Runs both integrity checks — the caselaw
// per-court count sanity check and the statute sample diff — composes a single
// verdict, persists an audit report, and returns it. It deliberately does NOT
// throw: the corpus index builder inspects the returned verdict and decides
// whether to flip the live pointer, so the "detect + halt + keep previous
// corpus" behavior lives at the one place that owns the pointer flip.
//
// The report is written to {indexRoot}/reconciliation/{ingestRunId}.json —
// OUTSIDE the staging build dir — so a failure audit survives the pruning of
// the rejected build.

import { join } from 'node:path'
import type { PerCourtCounts } from '../../ingestion/common/versioning'
import type { CurrentPointer, IndexFs } from '../index/atomicSwap'
import { checkCourtCounts, type CountCheckConfig } from './countCheck'
import type { ReconciliationReport, Verdict } from './report'
import {
  diffStatuteSamples,
  type LocalSampleLookup,
  type RefetchSample,
  type StatuteSample,
} from './statuteSampleDiff'

/** Subdir under the index root holding one persisted verdict per run. */
export const RECONCILIATION_DIR = 'reconciliation'

// Thrown by the index builder (never by the gate itself) when the gate returns
// a failing verdict, so the failure propagates as a typed error the CLI logs
// while the previous corpus is left untouched.
export class ReconciliationAbortedError extends Error {
  constructor(readonly report: ReconciliationReport) {
    super(
      `[TASK-011] reconciliation FAILED for ingestRunId=${report.ingestRunId}: ` +
        [...report.caselaw.failures, ...report.statute.failures].join('; '),
    )
    this.name = 'ReconciliationAbortedError'
  }
}

export interface ReconcileGateOptions {
  fs: IndexFs
  indexRoot: string
  /** Override the report dir; defaults to {indexRoot}/reconciliation. */
  reportDir?: string
  /** The current build's caselaw per-court counts (from the new manifest). */
  currentCaselawCounts: PerCourtCounts
  /** The previous good build's counts (from the prior reconciliation report). */
  previousCaselawCounts: PerCourtCounts | null
  countConfig: CountCheckConfig
  samples: StatuteSample[]
  localLookup: LocalSampleLookup
  refetch: RefetchSample
  /** Wall clock for checkedAt; defaults to real time. */
  wallClock?: () => Date
}

export interface ReconcileGateContext {
  ingestRunId: string
  versionTag: string
  /** The outgoing live pointer (kept for rollback), or null on first build. */
  previous: CurrentPointer | null
}

export type ReconcileGate = (ctx: ReconcileGateContext) => Promise<ReconciliationReport>

export function createReconcileGate(opts: ReconcileGateOptions): ReconcileGate {
  const reportDir = opts.reportDir ?? join(opts.indexRoot, RECONCILIATION_DIR)
  const wallClock = opts.wallClock ?? (() => new Date())

  return async (ctx) => {
    const caselaw = checkCourtCounts(opts.currentCaselawCounts, opts.previousCaselawCounts, opts.countConfig)
    const statute = await diffStatuteSamples(opts.samples, opts.localLookup, opts.refetch)

    const verdict: Verdict = caselaw.verdict === 'pass' && statute.verdict === 'pass' ? 'pass' : 'fail'
    const report: ReconciliationReport = {
      ingestRunId: ctx.ingestRunId,
      versionTag: ctx.versionTag,
      checkedAt: wallClock().toISOString(),
      verdict,
      caselaw,
      statute,
      caselawCounts: opts.currentCaselawCounts,
    }

    await opts.fs.mkdir(reportDir)
    await opts.fs.writeFile(join(reportDir, `${ctx.ingestRunId}.json`), `${JSON.stringify(report, null, 2)}\n`)

    const failures = [...caselaw.failures, ...statute.failures]
    console.log(
      `[TASK-011] reconciliation ingestRunId=${ctx.ingestRunId} verdict=${verdict} ` +
        `caselaw=${caselaw.skipped ? 'skipped' : caselaw.verdict} statute=${statute.verdict} ` +
        `failures=${failures.length}`,
    )

    return report
  }
}
