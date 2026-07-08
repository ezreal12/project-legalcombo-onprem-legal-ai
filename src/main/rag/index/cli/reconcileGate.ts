// Assembles the integrity-reconciliation gate for buildIndex.ts's CLI
// orchestration (TASK-011). Split out from buildIndex.ts so the --limit
// bypass and the previous-report read path are unit-testable against a fake
// IndexFs instead of only being exercised end-to-end by the live CLI.

import { join } from 'node:path'
import type { HttpFetch } from '../../../ingestion/statutes/download'
import type { CodeEntry } from '../../../ingestion/statutes/manifest'
import type { PerCourtCounts } from '../../../ingestion/common/versioning'
import { readCurrentPointer, type IndexFs } from '../atomicSwap'
import {
  DEFAULT_COUNT_CHECK_CONFIG,
  RECONCILIATION_DIR,
  createLiveRefetch,
  createReconcileGate,
  STATUTE_RECONCILE_SAMPLES,
  type LocalSection,
  type ReconcileGate,
  type ReconciliationReport,
} from '../../reconcile'

/** Key a captured local section by its (code, sectionNumber) sample identity. */
export function sampleKey(code: string, sectionNumber: string): string {
  return `${code}\t${sectionNumber}`
}

export interface BuildReconcileGateOptions {
  indexOut: string
  corpus: string
  caselawRunId: string
  /** A bounded smoke slice truncates the statute stream, so the local-sample
   *  capture would be incomplete and produce spurious missing-local
   *  failures — reconciliation is a full-build quality gate, not a
   *  smoke-slice one. `undefined` means unbounded (full build). */
  limit: number | undefined
  sampledLocal: Map<string, LocalSection>
  /** TLC manifest entries; fetched once by the caller (buildIndex.ts's
   *  main()) and shared with statute ingestion, so the gate does not trigger
   *  its own separate manifest fetch. */
  manifestEntries: CodeEntry[]
  http: HttpFetch
  fs: IndexFs
}

// Builds the integrity-reconciliation gate for a full build. Returns
// undefined for a bounded --limit run (see BuildReconcileGateOptions.limit).
export async function buildReconcileGate(opts: BuildReconcileGateOptions): Promise<ReconcileGate | undefined> {
  if (opts.limit !== undefined) return undefined

  const currentCaselawCounts = await readCaselawPerCourtCounts(opts.corpus, opts.caselawRunId, opts.fs)
  const previousCaselawCounts = await readPreviousCaselawCounts(opts.indexOut, opts.fs)

  return createReconcileGate({
    fs: opts.fs,
    indexRoot: opts.indexOut,
    currentCaselawCounts,
    previousCaselawCounts,
    countConfig: DEFAULT_COUNT_CHECK_CONFIG,
    samples: STATUTE_RECONCILE_SAMPLES,
    // sampledLocal is populated live by readStatuteDocuments as the build
    // streams; the gate reads it at flip time, by which point every statute
    // document has passed through.
    localLookup: (s) => opts.sampledLocal.get(sampleKey(s.code, s.sectionNumber)) ?? null,
    refetch: createLiveRefetch(opts.http, opts.manifestEntries),
  })
}

/** Read the current build's caselaw per-court counts from its manifest. */
export async function readCaselawPerCourtCounts(
  corpus: string,
  caselawRunId: string,
  fs: IndexFs,
): Promise<PerCourtCounts> {
  const manifestPath = join(corpus, 'caselaw', caselawRunId, 'manifest.json')
  const manifest = JSON.parse(await fs.readFile(manifestPath)) as { perCourtCounts: PerCourtCounts }
  return manifest.perCourtCounts
}

function isEnoent(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === 'ENOENT'
}

// Read the previous good build's caselaw counts from its persisted
// reconciliation report (the count-check baseline is self-carried there, so
// this does not depend on retained caselaw manifests). Returns null on a
// first-ever build (no previous pointer), or when the previous pointer's
// report file is simply absent (ENOENT) — the count check then self-skips
// rather than failing. Any OTHER error (a corrupted/unparsable report) is
// propagated instead of being silently treated as "no baseline": a
// corrupted previous reconciliation report is exactly the class of
// local-mirror corruption this pipeline exists to catch, so it must surface
// rather than silently disable the count check.
export async function readPreviousCaselawCounts(indexOut: string, fs: IndexFs): Promise<PerCourtCounts | null> {
  const previous = await readCurrentPointer(indexOut, fs)
  if (!previous) return null
  try {
    const reportRaw = await fs.readFile(join(indexOut, RECONCILIATION_DIR, `${previous.ingestRunId}.json`))
    return (JSON.parse(reportRaw) as ReconciliationReport).caselawCounts
  } catch (err) {
    if (isEnoent(err)) return null
    throw err
  }
}
