// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useRecoveryState } from '../../../src/renderer/src/hooks/useRecoveryState'

const CODE = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01'

function mockAppShell(overrides: {
  status?: ReturnType<typeof vi.fn>
  issue?: ReturnType<typeof vi.fn>
  submit?: ReturnType<typeof vi.fn>
}): void {
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    disclaimer: { get: vi.fn(), acknowledge: vi.fn() },
    recovery: {
      status: overrides.status ?? vi.fn().mockResolvedValue({ issued: false }),
      issue: overrides.issue ?? vi.fn().mockResolvedValue({ code: CODE }),
      submit: overrides.submit ?? vi.fn().mockResolvedValue({ ok: true }),
      unlock: vi.fn(),
    },
  }
}

describe('useRecoveryState', () => {
  it('starts loading, then issues a code and moves to display when none was issued yet', async () => {
    mockAppShell({})
    const { result } = renderHook(() => useRecoveryState())

    expect(result.current.status).toBe('loading')

    await waitFor(() => expect(result.current.status).toBe('display'))
    expect(result.current.code).toBe(CODE)
  })

  it('short-circuits straight to "done" when a code was already issued on a prior run', async () => {
    mockAppShell({ status: vi.fn().mockResolvedValue({ issued: true }) })
    const { result } = renderHook(() => useRecoveryState())

    await waitFor(() => expect(result.current.status).toBe('done'))
    expect(result.current.code).toBeNull()
  })

  it('proceedToConfirm moves display -> confirm, and a correct confirm moves confirm -> done', async () => {
    mockAppShell({ submit: vi.fn().mockResolvedValue({ ok: true }) })
    const { result } = renderHook(() => useRecoveryState())

    await waitFor(() => expect(result.current.status).toBe('display'))

    act(() => result.current.proceedToConfirm())
    expect(result.current.status).toBe('confirm')

    let confirmResult: string | null = 'not yet set'
    await act(async () => {
      confirmResult = await result.current.confirm(CODE)
    })

    expect(confirmResult).toBeNull()
    expect(result.current.status).toBe('done')
  })

  it('confirm returns the error and stays on "confirm" for a wrong code', async () => {
    mockAppShell({
      submit: vi.fn().mockResolvedValue({ ok: false, error: 'Incorrect recovery code' }),
    })
    const { result } = renderHook(() => useRecoveryState())

    await waitFor(() => expect(result.current.status).toBe('display'))
    act(() => result.current.proceedToConfirm())

    let confirmResult: string | null = null
    await act(async () => {
      confirmResult = await result.current.confirm('ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')
    })

    expect(confirmResult).toBe('Incorrect recovery code')
    expect(result.current.status).toBe('confirm')
  })
})
