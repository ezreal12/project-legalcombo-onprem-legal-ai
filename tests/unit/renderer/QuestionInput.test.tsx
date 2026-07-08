// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QuestionInput } from '../../../src/renderer/src/components/QuestionInput'
import { QUESTION_INPUT_LABEL } from '../../../src/renderer/src/research/text'

describe('QuestionInput', () => {
  it('exposes the question field with an explicit accessible label', () => {
    render(<QuestionInput onAsk={vi.fn()} />)
    expect(screen.getByLabelText(QUESTION_INPUT_LABEL)).toBeInTheDocument()
  })

  it('submits the trimmed question via the ask button', async () => {
    const onAsk = vi.fn()
    const user = userEvent.setup()
    render(<QuestionInput onAsk={onAsk} />)

    await user.type(screen.getByLabelText(QUESTION_INPUT_LABEL), '  Is a voluntary act required?  ')
    await user.click(screen.getByTestId('ask-button'))

    expect(onAsk).toHaveBeenCalledWith('Is a voluntary act required?')
  })

  it('submits with the keyboard alone (Enter in the field)', async () => {
    const onAsk = vi.fn()
    const user = userEvent.setup()
    render(<QuestionInput onAsk={onAsk} />)

    const input = screen.getByLabelText(QUESTION_INPUT_LABEL)
    input.focus()
    await user.keyboard('voluntary act{Enter}')

    expect(onAsk).toHaveBeenCalledWith('voluntary act')
  })

  it('ignores an empty or whitespace-only question', async () => {
    const onAsk = vi.fn()
    const user = userEvent.setup()
    render(<QuestionInput onAsk={onAsk} />)

    await user.type(screen.getByLabelText(QUESTION_INPUT_LABEL), '   ')
    await user.click(screen.getByTestId('ask-button'))

    expect(onAsk).not.toHaveBeenCalled()
  })

  it('suppresses the ask button while a run is in flight', () => {
    render(<QuestionInput onAsk={vi.fn()} busy />)
    expect(screen.queryByTestId('ask-button')).not.toBeInTheDocument()
  })
})
