// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OfflineReadyStep } from '../../../src/renderer/src/components/OfflineReadyStep'

describe('OfflineReadyStep', () => {
  it('confirms offline readiness and lists the three prepared facts', () => {
    render(<OfflineReadyStep corpusLastUpdatedAt={null} onFinish={vi.fn()} />)

    expect(screen.getByTestId('offline-ready-step')).toBeInTheDocument()
    // Model, corpus and recovery facts are all surfaced.
    expect(screen.getByTestId('offline-fact-model')).toBeInTheDocument()
    expect(screen.getByTestId('offline-fact-corpus')).toBeInTheDocument()
    expect(screen.getByTestId('offline-fact-recovery')).toBeInTheDocument()
  })

  it('shows the corpus last-updated date when one is available', () => {
    render(
      <OfflineReadyStep corpusLastUpdatedAt="2026-07-08T00:00:00.000Z" onFinish={vi.fn()} />,
    )
    expect(screen.getByTestId('offline-fact-corpus')).toHaveTextContent('2026')
  })

  it('invokes onFinish from a keyboard-operable start button', async () => {
    const onFinish = vi.fn()
    render(<OfflineReadyStep corpusLastUpdatedAt={null} onFinish={onFinish} />)

    const finish = screen.getByTestId('offline-finish')
    finish.focus()
    expect(finish).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(onFinish).toHaveBeenCalledOnce()
  })
})
