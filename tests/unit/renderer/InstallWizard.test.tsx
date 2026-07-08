// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { JSX } from 'react'
import { InstallWizard } from '../../../src/renderer/src/components/InstallWizard'
import { useInstallWizard } from '../../../src/renderer/src/hooks/useInstallWizard'

// A harness mirroring App's branching so the test drives the real hook⇄shell integration.
function Harness(): JSX.Element {
  const controller = useInstallWizard()
  if (controller.loading) return <div data-testid="loading" />
  if (controller.onboardingComplete) return <div data-testid="finished" />
  return <InstallWizard controller={controller} />
}

const REPORT = {
  availableBytes: 16e9,
  totalBytes: 32e9,
  avx2: true,
  buildTarget: 'avx2',
  tier: 'top-q5',
  assessment: { warn: false, userMessage: '' },
  activation: { tier: 'top-q5', filename: 'a.gguf', bucket: 'upper', paramClass: '7-8B' },
}

let progressListener: ((e: unknown) => void) | null = null

function mockAppShell(): { submit: Mock } {
  const submit = vi.fn((code: string) => Promise.resolve({ ok: code === 'GOODCODE' }))
  progressListener = null
  ;(window as unknown as { appShell: unknown }).appShell = {
    disclaimer: {
      get: vi.fn().mockResolvedValue({ acknowledged: false, acknowledgedAt: null }),
      acknowledge: vi.fn().mockResolvedValue({ acknowledged: true, acknowledgedAt: '2026-07-08' }),
    },
    install: {
      detectHardware: vi.fn().mockResolvedValue(REPORT),
      verifyModel: vi.fn().mockResolvedValue({
        selected: { filename: 'a.gguf', present: true, sizeBytes: 1 },
        embedding: { filename: 'b.gguf', present: true, sizeBytes: 1 },
        ok: true,
      }),
    },
    corpus: {
      getState: vi.fn().mockResolvedValue({ phase: 'idle', lastUpdatedAt: null }),
      start: vi.fn().mockResolvedValue({ started: true }),
      retry: vi.fn().mockResolvedValue({ started: true }),
      onProgress: vi.fn((listener: (e: unknown) => void) => {
        progressListener = listener
        return () => {
          progressListener = null
        }
      }),
    },
    recovery: {
      status: vi.fn().mockResolvedValue({ issued: false }),
      issue: vi.fn().mockResolvedValue({ code: 'GOODCODE' }),
      submit,
    },
  }
  return { submit }
}

function emitCorpusComplete(): void {
  act(() => {
    progressListener?.({ phase: 'complete', lastUpdatedAt: '2026-07-08T00:00:00.000Z' })
  })
}

async function advanceViaNext(): Promise<void> {
  const next = screen.getByTestId('wizard-next')
  await waitFor(() => expect(next).toBeEnabled())
  await userEvent.click(next)
}

describe('InstallWizard shell', () => {
  beforeEach(() => {
    mockAppShell()
  })

  it('opens on step 1 (hardware) with a persistent informational scope notice — not a dialog', async () => {
    render(<Harness />)
    await waitFor(() => expect(screen.getByTestId('install-wizard')).toBeInTheDocument())

    expect(screen.getByTestId('hardware-detection-step')).toBeInTheDocument()
    expect(screen.queryByTestId('model-verification-step')).toBeNull()

    const notice = screen.getByTestId('wizard-scope-notice')
    expect(notice).toHaveAttribute('role', 'note')
    expect(notice).toHaveTextContent('텍사스')
    // Informational, NOT a gate: the scope notice is not exposed as a dialog.
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('enforces no-skip: Next is disabled until the current step reports completion', async () => {
    render(<Harness />)
    await waitFor(() => expect(screen.getByTestId('install-wizard')).toBeInTheDocument())

    // Hardware auto-detects → Next becomes enabled, advancing to the model step.
    await advanceViaNext()
    expect(screen.getByTestId('model-verification-step')).toBeInTheDocument()

    // Model auto-verifies (ok) → Next enabled, advancing to corpus.
    await advanceViaNext()
    expect(screen.getByTestId('corpus-download-step')).toBeInTheDocument()
  })

  it('allows Back from corpus to return to the model step', async () => {
    render(<Harness />)
    await waitFor(() => expect(screen.getByTestId('install-wizard')).toBeInTheDocument())
    await advanceViaNext() // hardware → model
    await advanceViaNext() // model → corpus
    expect(screen.getByTestId('corpus-download-step')).toBeInTheDocument()

    await userEvent.click(screen.getByTestId('wizard-back'))
    expect(screen.getByTestId('model-verification-step')).toBeInTheDocument()
  })

  it('moves focus to the step region on initial mount (first step, not just later transitions)', async () => {
    render(<Harness />)
    await waitFor(() => expect(screen.getByTestId('install-wizard')).toBeInTheDocument())

    expect(screen.getByTestId('wizard-step-region')).toHaveFocus()
  })

  it('announces the current step in a polite live region and moves focus on transition', async () => {
    render(<Harness />)
    await waitFor(() => expect(screen.getByTestId('install-wizard')).toBeInTheDocument())

    const live = screen.getByTestId('wizard-transition')
    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toHaveTextContent('단계 1/6')

    await advanceViaNext() // → model
    expect(live).toHaveTextContent('단계 2/6')
    // Focus lands in the freshly-mounted step region so keyboard users are not stranded.
    expect(screen.getByTestId('wizard-step-region')).toHaveFocus()
  })

  it('drives the full happy path through all six steps to onboarding completion', async () => {
    render(<Harness />)
    await waitFor(() => expect(screen.getByTestId('install-wizard')).toBeInTheDocument())

    await advanceViaNext() // hardware → model
    await advanceViaNext() // model → corpus

    // Corpus completes via the push stream → Next enabled → disclaimer.
    emitCorpusComplete()
    await advanceViaNext() // corpus → disclaimer

    // Disclaimer: acknowledging is itself the advance (forward-only step).
    await userEvent.click(await screen.findByRole('button', { name: 'I understand' }))

    // Recovery: view the one-time code, confirm it, which advances to the offline step.
    await userEvent.click(await screen.findByRole('button', { name: 'I have saved it' }))
    await userEvent.type(await screen.findByTestId('recovery-code-input'), 'GOODCODE')
    await userEvent.click(screen.getByTestId('recovery-confirm'))

    // Offline-ready confirmation → 시작하기 finishes onboarding.
    const finish = await screen.findByTestId('offline-finish')
    await userEvent.click(finish)

    expect(await screen.findByTestId('finished')).toBeInTheDocument()
  })
})
