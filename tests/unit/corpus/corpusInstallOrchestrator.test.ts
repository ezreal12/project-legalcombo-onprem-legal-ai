import { describe, it, expect, vi } from 'vitest'
import { runCorpusInstall } from '../../../src/main/corpus/corpusInstallOrchestrator'
import type { CorpusInstallDeps, CorpusInstallSteps } from '../../../src/main/corpus/corpusInstallOrchestrator'
import type { CorpusProgress } from '../../../src/shared/corpus/progress'

const ISO = '2026-07-08T00:00:00.000Z'

/** Build deps with a controllable monotonic clock and captured emissions. */
function makeDeps(steps: CorpusInstallSteps): {
  deps: CorpusInstallDeps
  emitted: CorpusProgress[]
  recordFreshness: ReturnType<typeof vi.fn>
  setNow: (ms: number) => void
} {
  const emitted: CorpusProgress[] = []
  const recordFreshness = vi.fn()
  let nowMs = 0
  const deps: CorpusInstallDeps = {
    steps,
    emit: (p) => emitted.push(p),
    recordFreshness,
    clock: () => nowMs,
    now: () => new Date(ISO),
  }
  return { deps, emitted, recordFreshness, setNow: (ms) => (nowMs = ms) }
}

describe('runCorpusInstall', () => {
  it('streams download → index → reconcile → complete and records freshness exactly once', async () => {
    const steps: CorpusInstallSteps = {
      downloadCaselaw: async (onProgress) => {
        onProgress({ receivedBytes: 1000, totalBytes: 1000 })
      },
      buildIndex: async (reporter) => {
        reporter.index({ codesDone: 15, codesTotal: 30, chunksEmbedded: 500 })
        reporter.reconcile()
      },
    }
    const { deps, emitted, recordFreshness } = makeDeps(steps)

    await runCorpusInstall(deps)

    const phases = emitted.map((e) => e.phase)
    expect(phases).toEqual([
      'caselaw-download',
      'statutes-index',
      'reconcile',
      'complete',
    ])
    expect(emitted.at(-1)).toEqual({ phase: 'complete', lastUpdatedAt: ISO })
    expect(recordFreshness).toHaveBeenCalledTimes(1)
    expect(recordFreshness).toHaveBeenCalledWith(ISO)
  })

  it('maps caselaw byte-progress to percent and throughput-based ETA', async () => {
    const setNowRef = { fn: (_ms: number) => {} }
    const steps: CorpusInstallSteps = {
      downloadCaselaw: async (onProgress) => {
        setNowRef.fn(1000) // 1s elapsed at first sample
        onProgress({ receivedBytes: 500, totalBytes: 1000 })
      },
      buildIndex: async () => {},
    }
    const { deps, emitted, setNow } = makeDeps(steps)
    setNowRef.fn = setNow

    await runCorpusInstall(deps)

    expect(emitted[0]).toEqual({
      phase: 'caselaw-download',
      receivedBytes: 500,
      totalBytes: 1000,
      percent: 50,
      etaSeconds: 1,
    })
  })

  it('throttles rapid caselaw-download progress events by wall-clock time, always flushing the final byte count', async () => {
    const setNowRef = { fn: (_ms: number) => {} }
    const steps: CorpusInstallSteps = {
      downloadCaselaw: async (onProgress) => {
        setNowRef.fn(0)
        onProgress({ receivedBytes: 100, totalBytes: 1000 }) // t=0ms: first event, always emitted
        setNowRef.fn(50)
        onProgress({ receivedBytes: 200, totalBytes: 1000 }) // t=50ms: within throttle window, dropped
        setNowRef.fn(90)
        onProgress({ receivedBytes: 300, totalBytes: 1000 }) // t=90ms: still within window, dropped
        setNowRef.fn(250)
        onProgress({ receivedBytes: 400, totalBytes: 1000 }) // t=250ms: window elapsed, emitted
        setNowRef.fn(260)
        onProgress({ receivedBytes: 1000, totalBytes: 1000 }) // t=260ms: final byte, always emitted
      },
      buildIndex: async () => {},
    }
    const { deps, emitted, setNow } = makeDeps(steps)
    setNowRef.fn = setNow

    await runCorpusInstall(deps)

    const downloadEvents = emitted.filter((e) => e.phase === 'caselaw-download')
    expect(downloadEvents.map((e) => e.receivedBytes)).toEqual([100, 400, 1000])
  })

  it('computes index percent from codes completed', async () => {
    const steps: CorpusInstallSteps = {
      downloadCaselaw: async () => {},
      buildIndex: async (reporter) => {
        reporter.index({ codesDone: 3, codesTotal: 4, chunksEmbedded: 12 })
      },
    }
    const { deps, emitted } = makeDeps(steps)

    await runCorpusInstall(deps)

    expect(emitted.find((e) => e.phase === 'statutes-index')).toEqual({
      phase: 'statutes-index',
      codesDone: 3,
      codesTotal: 4,
      chunksEmbedded: 12,
      percent: 75,
    })
  })

  it('emits a retriable error and never completes or records freshness when the download fails', async () => {
    const steps: CorpusInstallSteps = {
      downloadCaselaw: async () => {
        throw new Error('response aborted mid-stream')
      },
      buildIndex: async () => {
        throw new Error('should not reach index build')
      },
    }
    const { deps, emitted, recordFreshness } = makeDeps(steps)

    await runCorpusInstall(deps)

    expect(emitted.at(-1)).toEqual({
      phase: 'error',
      message: 'response aborted mid-stream',
      retriable: true,
    })
    expect(emitted.some((e) => e.phase === 'complete')).toBe(false)
    expect(recordFreshness).not.toHaveBeenCalled()
  })

  it('surfaces a reconcile-gate abort as a retriable error (previous corpus retained)', async () => {
    const steps: CorpusInstallSteps = {
      downloadCaselaw: async () => {},
      buildIndex: async () => {
        throw new Error('reconciliation aborted: caselaw count out of band')
      },
    }
    const { deps, emitted, recordFreshness } = makeDeps(steps)

    await runCorpusInstall(deps)

    const last = emitted.at(-1)
    expect(last?.phase).toBe('error')
    expect(last).toMatchObject({ retriable: true })
    expect(recordFreshness).not.toHaveBeenCalled()
  })

  it('does not reject even when a step throws (detached run must never leak an unhandled rejection)', async () => {
    const steps: CorpusInstallSteps = {
      downloadCaselaw: async () => {
        throw new Error('boom')
      },
      buildIndex: async () => {},
    }
    const { deps } = makeDeps(steps)
    await expect(runCorpusInstall(deps)).resolves.toBeUndefined()
  })

  it('extracts a message from a non-Error thrown value', async () => {
    const steps: CorpusInstallSteps = {
      downloadCaselaw: async () => {
        throw 'plain string failure'
      },
      buildIndex: async () => {},
    }
    const { deps, emitted } = makeDeps(steps)

    await runCorpusInstall(deps)

    expect(emitted.at(-1)).toMatchObject({
      phase: 'error',
      message: 'plain string failure',
    })
  })
})
