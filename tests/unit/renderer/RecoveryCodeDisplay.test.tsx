// @vitest-environment jsdom
import type { JSX } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecoveryCodeDisplay } from '../../../src/renderer/src/components/RecoveryCodeDisplay'

const CODE = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01'

describe('RecoveryCodeDisplay', () => {
  it('shows the code and calls onSaved when the sole control is activated', async () => {
    const onSaved = vi.fn()
    const user = userEvent.setup()
    render(<RecoveryCodeDisplay code={CODE} onSaved={onSaved} />)

    expect(screen.getByTestId('recovery-code-value')).toHaveTextContent(CODE)
    await user.click(screen.getByTestId('recovery-saved'))

    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('places initial focus on the "I have saved it" control', async () => {
    render(<RecoveryCodeDisplay code={CODE} onSaved={vi.fn()} />)
    await waitFor(() => expect(screen.getByTestId('recovery-saved')).toHaveFocus())
  })

  it('traps Tab focus within the dialog (aria-modal="true" is actually enforced)', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button data-testid="outside-before">before</button>
        <RecoveryCodeDisplay code={CODE} onSaved={vi.fn()} />
        <button data-testid="outside-after">after</button>
      </>,
    )

    const savedButton = screen.getByTestId('recovery-saved')
    await waitFor(() => expect(savedButton).toHaveFocus())

    // Only one focusable control exists in this dialog: Tab from it wraps back to itself.
    await user.tab()
    expect(document.activeElement).not.toBe(screen.getByTestId('outside-after'))
    expect(savedButton).toHaveFocus()
  })

  it('restores focus to the previously focused element when the dialog unmounts', async () => {
    function Wrapper({ show }: { show: boolean }): JSX.Element {
      return (
        <>
          <button data-testid="trigger">open</button>
          {show && <RecoveryCodeDisplay code={CODE} onSaved={vi.fn()} />}
        </>
      )
    }

    const { rerender } = render(<Wrapper show={false} />)
    const trigger = screen.getByTestId('trigger')
    trigger.focus()
    expect(trigger).toHaveFocus()

    rerender(<Wrapper show={true} />)
    await waitFor(() => expect(screen.getByTestId('recovery-saved')).toHaveFocus())

    rerender(<Wrapper show={false} />)

    await waitFor(() => expect(trigger).toHaveFocus())
  })
})
