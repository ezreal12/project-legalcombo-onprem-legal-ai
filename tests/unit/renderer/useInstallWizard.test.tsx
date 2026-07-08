// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useInstallWizard } from '../../../src/renderer/src/hooks/useInstallWizard'

interface AppShellOverrides {
  acknowledged?: boolean
  recoveryIssued?: boolean
  corpusPhase?: 'idle' | 'running' | 'complete' | 'error'
}

function mockAppShell(o: AppShellOverrides = {}): void {
  ;(window as unknown as { appShell: unknown }).appShell = {
    disclaimer: {
      get: vi.fn().mockResolvedValue({ acknowledged: o.acknowledged ?? false, acknowledgedAt: null }),
    },
    recovery: {
      status: vi.fn().mockResolvedValue({ issued: o.recoveryIssued ?? false }),
    },
    corpus: {
      getState: vi.fn().mockResolvedValue({ phase: o.corpusPhase ?? 'idle', lastUpdatedAt: null }),
    },
  }
}

describe('useInstallWizard — orchestration', () => {
  beforeEach(() => mockAppShell())

  it('starts loading, then resolves a fresh install to step 1 (hardware), not complete', async () => {
    const { result } = renderHook(() => useInstallWizard())
    expect(result.current.loading).toBe(true)

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.step).toBe('hardware')
    expect(result.current.index).toBe(0)
    expect(result.current.onboardingComplete).toBe(false)
  })

  it('treats an install with all three persisted milestones as already complete (no wizard)', async () => {
    mockAppShell({ acknowledged: true, recoveryIssued: true, corpusPhase: 'complete' })
    const { result } = renderHook(() => useInstallWizard())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.onboardingComplete).toBe(true)
  })

  it('resumes an interrupted install at the earliest unfinished step', async () => {
    mockAppShell({ acknowledged: false, recoveryIssued: false, corpusPhase: 'complete' })
    const { result } = renderHook(() => useInstallWizard())

    await waitFor(() => expect(result.current.loading).toBe(false))
    // Corpus done but not acknowledged → resume at disclaimer.
    expect(result.current.step).toBe('disclaimer')
  })

  it('enforces no-skip: next() is a no-op until the current step reports completion', async () => {
    const { result } = renderHook(() => useInstallWizard())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.canNext).toBe(false)
    act(() => result.current.next())
    expect(result.current.index).toBe(0)

    act(() => result.current.report({ hardwareReady: true }))
    expect(result.current.canNext).toBe(true)
    act(() => result.current.next())
    expect(result.current.step).toBe('model')
  })

  it('reportAndAdvance records a signal and moves forward in one step (forward-only steps)', async () => {
    mockAppShell({ corpusPhase: 'complete' })
    const { result } = renderHook(() => useInstallWizard())
    await waitFor(() => expect(result.current.loading).toBe(false))
    // Resumes at disclaimer.
    expect(result.current.step).toBe('disclaimer')

    act(() => result.current.reportAndAdvance({ acknowledged: true }))
    expect(result.current.step).toBe('recovery')
  })

  it('allows Back only from model and corpus', async () => {
    const { result } = renderHook(() => useInstallWizard())
    await waitFor(() => expect(result.current.loading).toBe(false))

    // hardware: no back
    expect(result.current.canBack).toBe(false)
    act(() => result.current.report({ hardwareReady: true }))
    act(() => result.current.next())
    // model: back allowed
    expect(result.current.step).toBe('model')
    expect(result.current.canBack).toBe(true)
    act(() => result.current.back())
    expect(result.current.step).toBe('hardware')
  })

  it('finish() marks onboarding complete (offline step hand-off)', async () => {
    const { result } = renderHook(() => useInstallWizard())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.onboardingComplete).toBe(false)
    act(() => result.current.finish())
    expect(result.current.onboardingComplete).toBe(true)
  })

  it('surfaces a plain-language error and stops loading when the mount-time signal read fails', async () => {
    ;(window as unknown as { appShell: unknown }).appShell = {
      disclaimer: { get: vi.fn().mockRejectedValue(new Error('disk error')) },
      recovery: { status: vi.fn().mockResolvedValue({ issued: false }) },
      corpus: { getState: vi.fn().mockResolvedValue({ phase: 'idle', lastUpdatedAt: null }) },
    }
    const { result } = renderHook(() => useInstallWizard())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.loadError).not.toBeNull()
    expect(result.current.onboardingComplete).toBe(false)
  })

  it('retry() re-attempts the mount-time signal read and clears the error on success', async () => {
    const get = vi
      .fn()
      .mockRejectedValueOnce(new Error('disk error'))
      .mockResolvedValueOnce({ acknowledged: false, acknowledgedAt: null })
    ;(window as unknown as { appShell: unknown }).appShell = {
      disclaimer: { get },
      recovery: { status: vi.fn().mockResolvedValue({ issued: false }) },
      corpus: { getState: vi.fn().mockResolvedValue({ phase: 'idle', lastUpdatedAt: null }) },
    }
    const { result } = renderHook(() => useInstallWizard())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.loadError).not.toBeNull()

    act(() => result.current.retry())
    expect(result.current.loading).toBe(true)

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.loadError).toBeNull()
    expect(result.current.step).toBe('hardware')
  })
})
