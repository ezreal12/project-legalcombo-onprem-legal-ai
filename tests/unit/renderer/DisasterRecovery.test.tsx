// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DisasterRecovery } from '../../../src/renderer/src/components/DisasterRecovery'

function mockAppShell(unlock: ReturnType<typeof vi.fn>): void {
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    disclaimer: { get: vi.fn(), acknowledge: vi.fn() },
    recovery: {
      status: vi.fn(),
      issue: vi.fn(),
      submit: vi.fn(),
      unlock,
    },
  }
}

describe('DisasterRecovery (boot-time recovery screen, OS credential store lost)', () => {
  beforeEach(() => {
    mockAppShell(vi.fn())
  })

  it('submits the entered code via window.appShell.recovery.unlock', async () => {
    const unlock = vi.fn().mockResolvedValue({ ok: true })
    mockAppShell(unlock)
    const user = userEvent.setup()
    render(<DisasterRecovery />)

    await user.type(screen.getByTestId('recovery-code-input'), 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')
    await user.click(screen.getByTestId('recovery-confirm'))

    await waitFor(() =>
      expect(unlock).toHaveBeenCalledWith('ABCD-EFGH-JKMN-PQRS-TVWX-YZ01'),
    )
  })

  it('shows the returned error in the aria-live region for a wrong code (AC#3)', async () => {
    const unlock = vi.fn().mockResolvedValue({ ok: false, error: 'Incorrect recovery code' })
    mockAppShell(unlock)
    const user = userEvent.setup()
    render(<DisasterRecovery />)

    await user.type(screen.getByTestId('recovery-code-input'), 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')
    await user.click(screen.getByTestId('recovery-confirm'))

    const errorRegion = screen.getByTestId('recovery-error')
    await waitFor(() => expect(errorRegion).toHaveTextContent('Incorrect recovery code'))
    expect(errorRegion).toHaveAttribute('aria-live', 'assertive')
  })
})
