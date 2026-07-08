// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useResearch } from '../../../src/renderer/src/hooks/useResearch'
import type { ResearchProgress } from '../../../src/shared/rag/research'

let progressListener: ((p: ResearchProgress) => void) | null
let unsubscribe: ReturnType<typeof vi.fn>
let ask: ReturnType<typeof vi.fn>
let abort: ReturnType<typeof vi.fn>
let getState: ReturnType<typeof vi.fn>

beforeEach(() => {
  progressListener = null
  unsubscribe = vi.fn()
  ask = vi.fn().mockResolvedValue({ accepted: true })
  abort = vi.fn().mockResolvedValue({ aborted: true })
  getState = vi.fn().mockResolvedValue({ phase: 'complete', lastUpdatedAt: '2026-06-01T00:00:00.000Z' })
  ;(window as unknown as { appShell: unknown }).appShell = {
    corpus: { getState },
    research: {
      ask,
      abort,
      onProgress: (listener: (p: ResearchProgress) => void) => {
        progressListener = listener
        return unsubscribe
      },
    },
  }
})

afterEach(() => {
  delete (window as unknown as { appShell?: unknown }).appShell
})

describe('useResearch', () => {
  it('hydrates the corpus last-updated timestamp on mount', async () => {
    const { result } = renderHook(() => useResearch())
    await waitFor(() => expect(result.current.lastUpdatedAt).toBe('2026-06-01T00:00:00.000Z'))
  })

  it('ask() starts the pipeline and enters the searching state', () => {
    const { result } = renderHook(() => useResearch())
    act(() => result.current.ask('is a voluntary act required?'))

    expect(ask).toHaveBeenCalledTimes(1)
    const [question, requestId] = ask.mock.calls[0]
    expect(question).toBe('is a voluntary act required?')
    expect(typeof requestId).toBe('string')
    expect(result.current.state.status).toBe('searching')
    expect(result.current.state.requestId).toBe(requestId)
  })

  it('applies pushed progress events for the active request', () => {
    const { result } = renderHook(() => useResearch())
    act(() => result.current.ask('q'))
    const requestId = result.current.state.requestId!

    act(() => progressListener!({ requestId, phase: 'generating' }))
    expect(result.current.state.status).toBe('generating')

    act(() =>
      progressListener!({
        requestId,
        phase: 'answer',
        answer: {
          kind: 'answer',
          text: 'ok',
          citations: [],
          scope: { jurisdictions: [], courts: [], asOfDate: null },
        },
      }),
    )
    expect(result.current.state.status).toBe('answer')
  })

  it('abort() aborts the current request by id', () => {
    const { result } = renderHook(() => useResearch())
    act(() => result.current.ask('q'))
    const requestId = result.current.state.requestId!

    act(() => result.current.abort())
    expect(abort).toHaveBeenCalledWith(requestId)
  })

  it('unsubscribes from the progress stream on unmount (no leaked listeners)', () => {
    const { unmount } = renderHook(() => useResearch())
    unmount()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })
})
