// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CorpusDownloadStepView } from '../../../src/renderer/src/components/CorpusDownloadStep'
import type { CorpusProgress } from '../../../src/shared/corpusIpcChannels'

const noop = (): void => {}

function renderView(props: {
  phase?: 'idle' | 'running' | 'complete' | 'error'
  lastUpdatedAt?: string | null
  progress?: CorpusProgress | null
  onStart?: () => void
  onRetry?: () => void
}) {
  return render(
    <CorpusDownloadStepView
      phase={props.phase ?? 'idle'}
      lastUpdatedAt={props.lastUpdatedAt ?? null}
      progress={props.progress ?? null}
      onStart={props.onStart ?? noop}
      onRetry={props.onRetry ?? noop}
    />,
  )
}

describe('CorpusDownloadStepView', () => {
  it('offers a start control when idle and invokes onStart when clicked', async () => {
    const onStart = vi.fn()
    renderView({ phase: 'idle', onStart })

    const button = screen.getByTestId('corpus-start')
    await userEvent.click(button)
    expect(onStart).toHaveBeenCalledOnce()
    expect(screen.queryByTestId('corpus-progress')).toBeNull()
  })

  it('renders a determinate progress bar with percent and ETA during download', () => {
    renderView({
      phase: 'running',
      progress: { phase: 'caselaw-download', receivedBytes: 5, totalBytes: 10, percent: 50, etaSeconds: 30 },
    })

    const bar = screen.getByTestId('corpus-progress')
    expect(bar).toHaveAttribute('value', '50')
    expect(bar).toHaveAttribute('max', '100')
    expect(bar).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByTestId('corpus-percent')).toHaveTextContent('50%')
    expect(screen.getByTestId('corpus-eta')).toHaveTextContent('30초')
  })

  it('associates the progress bar with the phase label as its accessible name', () => {
    renderView({
      phase: 'running',
      progress: { phase: 'caselaw-download', receivedBytes: 5, totalBytes: 10, percent: 50, etaSeconds: 30 },
    })

    const bar = screen.getByTestId('corpus-progress')
    const labelledBy = bar.getAttribute('aria-labelledby')
    expect(labelledBy).toBeTruthy()
    expect(document.getElementById(labelledBy!)).toHaveTextContent('다운로드')
  })

  it('exposes a polite live region announcing the current coarse milestone', () => {
    renderView({
      phase: 'running',
      progress: { phase: 'caselaw-download', receivedBytes: 5, totalBytes: 10, percent: 50, etaSeconds: 30 },
    })

    const status = screen.getByTestId('corpus-status')
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveTextContent('50%')
  })

  it('renders an indeterminate bar (no value) during the reconcile check', () => {
    renderView({ phase: 'running', progress: { phase: 'reconcile' } })

    const bar = screen.getByTestId('corpus-progress')
    expect(bar).not.toHaveAttribute('value')
    expect(screen.getByTestId('corpus-status')).toHaveTextContent('무결성')
  })

  it('announces completion with the last-updated timestamp and hides the start control', () => {
    renderView({ phase: 'complete', lastUpdatedAt: '2026-07-08T00:00:00.000Z' })

    const complete = screen.getByTestId('corpus-complete')
    expect(complete).toBeInTheDocument()
    expect(screen.getByTestId('corpus-last-updated')).not.toHaveTextContent('—')
    expect(screen.queryByTestId('corpus-start')).toBeNull()

    // The 'running' phase's live region unmounts in the same render as the transition to
    // 'complete' (React batches setProgress+setPhase), so completion must be announced by
    // its own live region on mount, independent of RunningView's.
    expect(complete).toHaveAttribute('role', 'status')
    expect(complete).toHaveAttribute('aria-live', 'polite')
  })

  it('surfaces a failure in an assertive alert with a retry control', async () => {
    const onRetry = vi.fn()
    renderView({
      phase: 'error',
      progress: { phase: 'error', message: '네트워크 연결이 끊어졌습니다', retriable: true },
      onRetry,
    })

    const alert = screen.getByTestId('corpus-error')
    expect(alert).toHaveAttribute('role', 'alert')
    expect(alert).toHaveTextContent('네트워크 연결이 끊어졌습니다')

    await userEvent.click(screen.getByTestId('corpus-retry'))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})
