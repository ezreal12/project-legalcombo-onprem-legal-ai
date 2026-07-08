import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { IndexFs } from '../../../../src/main/rag/index/atomicSwap'
import type { PerCourtCounts } from '../../../../src/main/ingestion/common/versioning'
import {
  RECONCILIATION_DIR,
  ReconciliationAbortedError,
  createReconcileGate,
  type ReconcileGateOptions,
} from '../../../../src/main/rag/reconcile/reconcile'
import type { RemoteSection, StatuteSample } from '../../../../src/main/rag/reconcile/statuteSampleDiff'

const REMOTE: RemoteSection = { catchline: 'PROOF BEYOND A REASONABLE DOUBT', text: 'presumed innocent' }
const SAMPLES: StatuteSample[] = [{ code: 'PE', sectionNumber: '2.01' }]

function counts(opinionsByCourt: Record<string, number>): PerCourtCounts {
  const out: PerCourtCounts = {}
  for (const [court, opinions] of Object.entries(opinionsByCourt)) out[court] = { clusters: opinions, opinions }
  return out
}

// In-memory IndexFs recording writes, so the gate's report persistence is
// asserted without touching disk.
function fakeFs(): { fs: IndexFs; files: Map<string, string>; mkdirs: string[] } {
  const files = new Map<string, string>()
  const mkdirs: string[] = []
  const fs: IndexFs = {
    async readFile(path) {
      const data = files.get(path)
      if (data === undefined) {
        const err = new Error('ENOENT') as NodeJS.ErrnoException
        err.code = 'ENOENT'
        throw err
      }
      return data
    },
    async writeFile(path, data) {
      files.set(path, data)
    },
    async rename(from, to) {
      const d = files.get(from)
      if (d !== undefined) {
        files.delete(from)
        files.set(to, d)
      }
    },
    async mkdir(path) {
      mkdirs.push(path)
    },
    async readdir() {
      return []
    },
    async rm() {},
  }
  return { fs, files, mkdirs }
}

function baseOptions(overrides: Partial<ReconcileGateOptions> = {}): ReconcileGateOptions {
  const { fs } = fakeFs()
  return {
    fs,
    indexRoot: '/idx',
    currentCaselawCounts: counts({ tex: 100 }),
    previousCaselawCounts: counts({ tex: 100 }),
    countConfig: { minRatio: 0.9, maxRatio: 1.3 },
    samples: SAMPLES,
    localLookup: () => ({ ...REMOTE }),
    refetch: async () => REMOTE,
    wallClock: () => new Date('2026-07-08T00:00:00.000Z'),
    ...overrides,
  }
}

const CTX = { ingestRunId: 'run-1', versionTag: 'v1', previous: null }

describe('createReconcileGate', () => {
  it('passes when both checks pass, persists the report, and carries the current counts forward', async () => {
    const { fs, files, mkdirs } = fakeFs()
    const gate = createReconcileGate(baseOptions({ fs }))

    const report = await gate(CTX)

    expect(report.verdict).toBe('pass')
    expect(report.caselaw.verdict).toBe('pass')
    expect(report.statute.verdict).toBe('pass')
    expect(report.ingestRunId).toBe('run-1')
    expect(report.caselawCounts).toEqual(counts({ tex: 100 }))

    const reportPath = join('/idx', RECONCILIATION_DIR, 'run-1.json')
    expect(mkdirs).toContain(join('/idx', RECONCILIATION_DIR))
    expect(files.has(reportPath)).toBe(true)
    expect(JSON.parse(files.get(reportPath)!).verdict).toBe('pass')
  })

  it('fails (but does NOT throw) when the statute check fails, and still persists the audit report', async () => {
    const { fs, files } = fakeFs()
    const gate = createReconcileGate(baseOptions({ fs, localLookup: () => null }))

    const report = await gate(CTX)

    expect(report.verdict).toBe('fail')
    expect(report.statute.verdict).toBe('fail')
    // The audit report survives even on failure — it is written outside the
    // staging build dir precisely so it outlives the pruned rejected build.
    const reportPath = join('/idx', RECONCILIATION_DIR, 'run-1.json')
    expect(files.has(reportPath)).toBe(true)
    expect(JSON.parse(files.get(reportPath)!).verdict).toBe('fail')
  })

  it('fails when the caselaw count check fails', async () => {
    const gate = createReconcileGate(
      baseOptions({ currentCaselawCounts: counts({ tex: 10 }), previousCaselawCounts: counts({ tex: 100 }) }),
    )

    const report = await gate(CTX)

    expect(report.verdict).toBe('fail')
    expect(report.caselaw.verdict).toBe('fail')
  })

  it('carries the report on the ReconciliationAbortedError for the builder to surface', () => {
    const gate = createReconcileGate(baseOptions())
    // The report shape the builder throws with on a failing gate.
    const err = new ReconciliationAbortedError({
      ingestRunId: 'run-1',
      versionTag: 'v1',
      checkedAt: '2026-07-08T00:00:00.000Z',
      verdict: 'fail',
      caselaw: { verdict: 'pass', deltas: [], failures: [], skipped: false },
      statute: { verdict: 'fail', diffs: [], failures: ['statute PE 2.01: missing'] },
      caselawCounts: counts({ tex: 100 }),
    })

    expect(err).toBeInstanceOf(Error)
    expect(err.report.verdict).toBe('fail')
    expect(err.message).toContain('run-1')
    void gate
  })
})
