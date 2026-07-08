// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ModelVerificationStepView } from '../../../src/renderer/src/components/ModelVerificationStep'
import { summarizeModelVerification } from '../../../src/shared/llm/bundledModelVerification'

const okView = summarizeModelVerification({
  selected: { filename: 'a.gguf', present: true, sizeBytes: 1 },
  embedding: { filename: 'b.gguf', present: true, sizeBytes: 1 },
  ok: true,
})

const missingView = summarizeModelVerification({
  selected: { filename: 'a.gguf', present: false, sizeBytes: 0 },
  embedding: { filename: 'b.gguf', present: true, sizeBytes: 1 },
  ok: false,
})

const noop = (): void => {}

describe('ModelVerificationStepView', () => {
  it('shows a polite live status while verification is in progress', () => {
    render(<ModelVerificationStepView verifying={true} view={null} onRetry={noop} />)

    const status = screen.getByTestId('model-verifying')
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    // No retry offered mid-verification.
    expect(screen.queryByTestId('model-retry')).toBeNull()
  })

  it('confirms success and offers no error/retry when both models are present', () => {
    render(<ModelVerificationStepView verifying={false} view={okView} onRetry={noop} />)

    expect(screen.getByTestId('model-verified')).toBeInTheDocument()
    expect(screen.queryByTestId('model-error')).toBeNull()
    expect(screen.queryByTestId('model-retry')).toBeNull()
  })

  it('surfaces a missing model as an assertive alert with a plain-language reason and Retry', async () => {
    const onRetry = vi.fn()
    render(<ModelVerificationStepView verifying={false} view={missingView} onRetry={onRetry} />)

    const alert = screen.getByTestId('model-error')
    expect(alert).toHaveAttribute('role', 'alert')
    // Plain-language: no filename/extension leaks to the user.
    expect(alert.textContent ?? '').not.toContain('.gguf')
    expect(alert).toHaveTextContent('답변')

    await userEvent.click(screen.getByTestId('model-retry'))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})
