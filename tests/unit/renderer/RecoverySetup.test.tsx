// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecoverySetup } from '../../../src/renderer/src/components/RecoverySetup'

const CODE = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01'

function mockAppShell(): void {
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    disclaimer: { get: vi.fn(), acknowledge: vi.fn() },
    recovery: {
      status: vi.fn().mockResolvedValue({ issued: false }),
      issue: vi.fn().mockResolvedValue({ code: CODE }),
      submit: vi.fn().mockResolvedValue({ ok: true }),
      unlock: vi.fn(),
    },
  }
}

describe('RecoverySetup (first-run recovery-code state machine)', () => {
  beforeEach(() => {
    mockAppShell()
  })

  it('moves keyboard focus to the main content region once the confirm step succeeds', async () => {
    const user = userEvent.setup()
    render(
      <>
        <main data-testid="main-content" tabIndex={-1} />
        <RecoverySetup />
      </>,
    )

    await waitFor(() => expect(screen.getByTestId('recovery-code-value')).toHaveTextContent(CODE))
    await user.click(screen.getByTestId('recovery-saved'))

    await waitFor(() => expect(screen.getByTestId('recovery-code-input')).toHaveFocus())
    await user.type(screen.getByTestId('recovery-code-input'), CODE)
    await user.click(screen.getByTestId('recovery-confirm'))

    // The confirm dialog unmounts on success; focus must land somewhere
    // meaningful (the main content region) rather than falling back to <body>.
    await waitFor(() => expect(screen.getByTestId('main-content')).toHaveFocus())
  })
})
