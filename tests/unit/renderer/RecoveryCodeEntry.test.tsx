// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecoveryCodeEntry } from '../../../src/renderer/src/components/RecoveryCodeEntry'

describe('RecoveryCodeEntry', () => {
  it('shows a clear error in the aria-live region when the submitted code is wrong (AC#3)', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue('Incorrect recovery code')
    render(<RecoveryCodeEntry onSubmit={onSubmit} />)

    await user.type(screen.getByTestId('recovery-code-input'), 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')
    await user.click(screen.getByTestId('recovery-confirm'))

    const errorRegion = screen.getByTestId('recovery-error')
    await waitFor(() => expect(errorRegion).toHaveTextContent('Incorrect recovery code'))
    expect(errorRegion).toHaveAttribute('aria-live', 'assertive')
    expect(onSubmit).toHaveBeenCalledWith('ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')
  })

  it('refocuses the input after an error so a keyboard user can immediately retry', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue('Incorrect recovery code')
    render(<RecoveryCodeEntry onSubmit={onSubmit} />)

    await user.type(screen.getByTestId('recovery-code-input'), 'WRONG-CODE')
    await user.click(screen.getByTestId('recovery-confirm'))

    await waitFor(() => expect(screen.getByTestId('recovery-code-input')).toHaveFocus())
  })

  it('shows no error and does not block on a correct code', async () => {
    const onSubmit = vi.fn().mockResolvedValue(null)
    const user = userEvent.setup()
    render(<RecoveryCodeEntry onSubmit={onSubmit} />)

    await user.type(screen.getByTestId('recovery-code-input'), 'CORRECT-CODE')
    await user.click(screen.getByTestId('recovery-confirm'))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(screen.getByTestId('recovery-error')).toHaveTextContent('')
  })

  it('is fully keyboard operable: input takes initial focus and Enter submits the form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(null)
    render(<RecoveryCodeEntry onSubmit={onSubmit} />)

    await waitFor(() => expect(screen.getByTestId('recovery-code-input')).toHaveFocus())

    await user.keyboard('SOME-CODE')
    await user.keyboard('{Enter}')

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('SOME-CODE'))
  })

  it('traps Tab focus within the dialog so it cannot escape to content behind it', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button data-testid="outside-before">before</button>
        <RecoveryCodeEntry onSubmit={vi.fn().mockResolvedValue(null)} />
        <button data-testid="outside-after">after</button>
      </>,
    )

    const input = screen.getByTestId('recovery-code-input')
    const confirmButton = screen.getByTestId('recovery-confirm')
    await waitFor(() => expect(input).toHaveFocus())

    // Tab from the last focusable element in the dialog wraps back to the first.
    confirmButton.focus()
    await user.tab()
    expect(document.activeElement).not.toBe(screen.getByTestId('outside-after'))
    expect(input).toHaveFocus()

    // Shift+Tab from the first focusable element wraps to the last.
    await user.tab({ shift: true })
    expect(document.activeElement).not.toBe(screen.getByTestId('outside-before'))
    expect(confirmButton).toHaveFocus()
  })
})
