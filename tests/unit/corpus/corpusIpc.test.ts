import { describe, it, expect, vi } from 'vitest'
import {
  CORPUS_GET_STATE_CHANNEL,
  CORPUS_START_CHANNEL,
  CORPUS_RETRY_CHANNEL,
  type CorpusState,
} from '../../../src/shared/corpusIpcChannels'
import type { CorpusProgress } from '../../../src/shared/corpus/progress'
import { registerCorpusIpc, type CorpusIpcDeps } from '../../../src/main/ipc/corpusIpc'

/** Minimal ipcMain.handle capture, matching installHardwareIpc's test harness. */
function makeIpc(): {
  handlers: Map<string, (...args: unknown[]) => unknown>
  ipc: { handle: (channel: string, fn: (...args: unknown[]) => unknown) => void }
} {
  const handlers = new Map<string, (...args: unknown[]) => unknown>()
  return {
    handlers,
    ipc: { handle: (channel, fn) => handlers.set(channel, fn) },
  }
}

/** A `run` that resolves after emitting the given terminal sequence. */
function scriptedRun(events: CorpusProgress[]): CorpusIpcDeps['run'] {
  return async (emit) => {
    for (const e of events) emit(e)
  }
}

const COMPLETE: CorpusProgress = { phase: 'complete', lastUpdatedAt: '2026-07-08T00:00:00.000Z' }
const ERROR: CorpusProgress = { phase: 'error', message: 'network down', retriable: true }

describe('registerCorpusIpc', () => {
  it('registers the getState, start and retry handlers', () => {
    const { handlers, ipc } = makeIpc()
    registerCorpusIpc(ipc, {
      readFreshness: () => ({ lastUpdatedAt: null }),
      broadcast: vi.fn(),
      run: scriptedRun([]),
    })
    expect(handlers.has(CORPUS_GET_STATE_CHANNEL)).toBe(true)
    expect(handlers.has(CORPUS_START_CHANNEL)).toBe(true)
    expect(handlers.has(CORPUS_RETRY_CHANNEL)).toBe(true)
  })

  it('reports idle with no timestamp before any build', () => {
    const { handlers, ipc } = makeIpc()
    registerCorpusIpc(ipc, {
      readFreshness: () => ({ lastUpdatedAt: null }),
      broadcast: vi.fn(),
      run: scriptedRun([]),
    })
    expect(handlers.get(CORPUS_GET_STATE_CHANNEL)!()).toEqual<CorpusState>({
      phase: 'idle',
      lastUpdatedAt: null,
    })
  })

  it('reports complete with the persisted timestamp after a prior successful build', () => {
    const { handlers, ipc } = makeIpc()
    registerCorpusIpc(ipc, {
      readFreshness: () => ({ lastUpdatedAt: '2026-07-08T00:00:00.000Z' }),
      broadcast: vi.fn(),
      run: scriptedRun([]),
    })
    expect(handlers.get(CORPUS_GET_STATE_CHANNEL)!()).toEqual<CorpusState>({
      phase: 'complete',
      lastUpdatedAt: '2026-07-08T00:00:00.000Z',
    })
  })

  it('broadcasts each emitted progress event and transitions to complete on start', async () => {
    const { handlers, ipc } = makeIpc()
    const broadcast = vi.fn()
    const download: CorpusProgress = {
      phase: 'caselaw-download',
      receivedBytes: 5,
      totalBytes: 10,
      percent: 50,
      etaSeconds: 1,
    }
    let lastUpdatedAt: string | null = null
    registerCorpusIpc(ipc, {
      readFreshness: () => ({ lastUpdatedAt }),
      broadcast,
      run: async (emit) => {
        emit(download)
        lastUpdatedAt = '2026-07-08T00:00:00.000Z' // freshness store would have persisted
        emit(COMPLETE)
      },
    })

    await handlers.get(CORPUS_START_CHANNEL)!()

    expect(broadcast).toHaveBeenCalledWith(download)
    expect(broadcast).toHaveBeenCalledWith(COMPLETE)
    expect(handlers.get(CORPUS_GET_STATE_CHANNEL)!()).toEqual<CorpusState>({
      phase: 'complete',
      lastUpdatedAt: '2026-07-08T00:00:00.000Z',
    })
  })

  it('is idempotent: a second start while a run is in flight does not launch another run', async () => {
    const { handlers, ipc } = makeIpc()
    let runCount = 0
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    registerCorpusIpc(ipc, {
      readFreshness: () => ({ lastUpdatedAt: null }),
      broadcast: vi.fn(),
      run: async (emit) => {
        runCount++
        await gate
        emit(COMPLETE)
      },
    })

    void handlers.get(CORPUS_START_CHANNEL)!() // first run, stays pending on the gate
    void handlers.get(CORPUS_START_CHANNEL)!() // ignored while running
    expect(runCount).toBe(1)
    expect(handlers.get(CORPUS_GET_STATE_CHANNEL)!()).toMatchObject({ phase: 'running' })

    release()
    await Promise.resolve()
  })

  it('surfaces phase "error" after a failed run and lets retry launch a fresh run', async () => {
    const { handlers, ipc } = makeIpc()
    let runCount = 0
    let lastUpdatedAt: string | null = null
    registerCorpusIpc(ipc, {
      readFreshness: () => ({ lastUpdatedAt }),
      broadcast: vi.fn(),
      run: async (emit) => {
        runCount++
        if (runCount === 1) {
          emit(ERROR)
        } else {
          lastUpdatedAt = '2026-07-08T00:00:00.000Z' // a real run persists freshness on success
          emit(COMPLETE)
        }
      },
    })

    await handlers.get(CORPUS_START_CHANNEL)!()
    expect(handlers.get(CORPUS_GET_STATE_CHANNEL)!()).toMatchObject({ phase: 'error' })

    await handlers.get(CORPUS_RETRY_CHANNEL)!()
    expect(runCount).toBe(2)
    expect(handlers.get(CORPUS_GET_STATE_CHANNEL)!()).toMatchObject({ phase: 'complete' })
  })

  it('recovers from a run that resolves without emitting a terminal event (crashed utility process)', async () => {
    const { handlers, ipc } = makeIpc()
    const broadcast = vi.fn()
    registerCorpusIpc(ipc, {
      readFreshness: () => ({ lastUpdatedAt: null }),
      broadcast,
      // Simulates the child process dying (e.g. OOM/crash) before posting any
      // progress message: `run` resolves on process exit without ever calling `emit`.
      run: async () => {},
    })

    handlers.get(CORPUS_START_CHANNEL)!()
    // Flush the microtask queue so `run`'s resolution and its follow-up handling settle.
    await new Promise((resolve) => setImmediate(resolve))

    expect(handlers.get(CORPUS_GET_STATE_CHANNEL)!()).toMatchObject({ phase: 'error' })
    expect(broadcast).toHaveBeenCalledWith(
      expect.objectContaining({ phase: 'error', retriable: true }),
    )
  })
})
