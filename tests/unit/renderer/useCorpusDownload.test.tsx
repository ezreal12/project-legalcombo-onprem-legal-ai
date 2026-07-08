// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useCorpusDownload } from '../../../src/renderer/src/hooks/useCorpusDownload'
import type { CorpusProgress, CorpusState } from '../../../src/shared/corpusIpcChannels'

type Listener = (p: CorpusProgress) => void

function mockCorpus(overrides: {
  state?: CorpusState
  start?: ReturnType<typeof vi.fn>
  retry?: ReturnType<typeof vi.fn>
}): { emit: (p: CorpusProgress) => void; unsubscribe: ReturnType<typeof vi.fn> } {
  let listener: Listener | null = null
  const unsubscribe = vi.fn(() => {
    listener = null
  })
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    corpus: {
      getState: vi.fn().mockResolvedValue(overrides.state ?? { phase: 'idle', lastUpdatedAt: null }),
      start: overrides.start ?? vi.fn().mockResolvedValue({ started: true }),
      retry: overrides.retry ?? vi.fn().mockResolvedValue({ started: true }),
      onProgress: (l: Listener) => {
        listener = l
        return unsubscribe
      },
    },
  }
  return { emit: (p) => listener?.(p), unsubscribe }
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('useCorpusDownload', () => {
  it('hydrates its phase and lastUpdatedAt from getState on mount', async () => {
    mockCorpus({ state: { phase: 'complete', lastUpdatedAt: '2026-07-08T00:00:00.000Z' } })
    const { result } = renderHook(() => useCorpusDownload())

    await waitFor(() => expect(result.current.phase).toBe('complete'))
    expect(result.current.lastUpdatedAt).toBe('2026-07-08T00:00:00.000Z')
  })

  it('reflects streamed download progress and moves to running', async () => {
    const { emit } = mockCorpus({})
    const { result } = renderHook(() => useCorpusDownload())
    await waitFor(() => expect(result.current.phase).toBe('idle'))

    act(() =>
      emit({ phase: 'caselaw-download', receivedBytes: 5, totalBytes: 10, percent: 50, etaSeconds: 3 }),
    )

    expect(result.current.phase).toBe('running')
    expect(result.current.progress).toEqual({
      phase: 'caselaw-download',
      receivedBytes: 5,
      totalBytes: 10,
      percent: 50,
      etaSeconds: 3,
    })
  })

  it('captures the completion timestamp from a complete event', async () => {
    const { emit } = mockCorpus({})
    const { result } = renderHook(() => useCorpusDownload())
    await waitFor(() => expect(result.current.phase).toBe('idle'))

    act(() => emit({ phase: 'complete', lastUpdatedAt: '2026-07-08T12:00:00.000Z' }))

    expect(result.current.phase).toBe('complete')
    expect(result.current.lastUpdatedAt).toBe('2026-07-08T12:00:00.000Z')
  })

  it('moves to error on a failure event', async () => {
    const { emit } = mockCorpus({})
    const { result } = renderHook(() => useCorpusDownload())
    await waitFor(() => expect(result.current.phase).toBe('idle'))

    act(() => emit({ phase: 'error', message: 'network down', retriable: true }))

    expect(result.current.phase).toBe('error')
    expect(result.current.progress).toMatchObject({ phase: 'error', message: 'network down' })
  })

  it('start invokes the bridge and optimistically shows running', async () => {
    const start = vi.fn().mockResolvedValue({ started: true })
    mockCorpus({ start })
    const { result } = renderHook(() => useCorpusDownload())
    await waitFor(() => expect(result.current.phase).toBe('idle'))

    act(() => result.current.start())

    expect(start).toHaveBeenCalledOnce()
    expect(result.current.phase).toBe('running')
  })

  it('retry invokes the retry bridge', async () => {
    const retry = vi.fn().mockResolvedValue({ started: true })
    mockCorpus({ retry, state: { phase: 'error', lastUpdatedAt: null } })
    const { result } = renderHook(() => useCorpusDownload())
    await waitFor(() => expect(result.current.phase).toBe('error'))

    act(() => result.current.retry())

    expect(retry).toHaveBeenCalledOnce()
    expect(result.current.phase).toBe('running')
  })

  it('unsubscribes from the progress stream on unmount (no leaked listeners)', async () => {
    const { unsubscribe } = mockCorpus({})
    const { result, unmount } = renderHook(() => useCorpusDownload())
    await waitFor(() => expect(result.current.phase).toBe('idle'))

    unmount()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})
