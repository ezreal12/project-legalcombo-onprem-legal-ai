// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { App } from '../../../src/renderer/src/App'

interface Overrides {
  acknowledged?: boolean
  recoveryIssued?: boolean
  corpusPhase?: 'idle' | 'running' | 'complete' | 'error'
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

function mockAppShell(o: Overrides = {}): void {
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    disclaimer: {
      get: vi.fn().mockResolvedValue({ acknowledged: o.acknowledged ?? false, acknowledgedAt: null }),
      acknowledge: vi.fn(),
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
      getState: vi.fn().mockResolvedValue({ phase: o.corpusPhase ?? 'idle', lastUpdatedAt: null }),
      start: vi.fn(),
      retry: vi.fn(),
      onProgress: vi.fn(() => () => {}),
    },
    recovery: {
      status: vi.fn().mockResolvedValue({ issued: o.recoveryIssued ?? false }),
      issue: vi.fn(),
      submit: vi.fn(),
      unlock: vi.fn(),
    },
    matter: { create: vi.fn(), list: vi.fn().mockResolvedValue([]), delete: vi.fn() },
    research: { ask: vi.fn(), abort: vi.fn(), onProgress: vi.fn(() => () => {}) },
    errorLog: { reportError: vi.fn(), createReport: vi.fn() },
  }
}

/**
 * Full appShell for an onboarding-COMPLETE launch (disclaimer acknowledged, recovery issued,
 * corpus already built), so the wizard resolves onboardingComplete=true on mount and every
 * post-onboarding child (research workspace included) mounts without throwing.
 */
function mockAcknowledgedAppShell(): void {
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    disclaimer: { get: vi.fn().mockResolvedValue({ acknowledged: true }), acknowledge: vi.fn() },
    recovery: {
      status: vi.fn().mockResolvedValue({ issued: true }),
      issue: vi.fn(),
      submit: vi.fn(),
      unlock: vi.fn(),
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
      getState: vi.fn().mockResolvedValue({ phase: 'complete', lastUpdatedAt: null }),
      start: vi.fn(),
      retry: vi.fn(),
      onProgress: vi.fn(() => () => {}),
    },
    matter: { list: vi.fn().mockResolvedValue([]), create: vi.fn(), delete: vi.fn() },
    research: { ask: vi.fn(), abort: vi.fn(), onProgress: vi.fn(() => () => {}) },
    errorLog: { reportError: vi.fn(), createReport: vi.fn() },
  }
}

describe('App (renderer entry, boot-time recovery-mode routing)', () => {
  beforeEach(() => {
    mockAppShell()
  })

  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('mounts the disaster-recovery screen (not the normal app) when ?recovery=1', () => {
    window.history.replaceState(null, '', '/?recovery=1')

    render(<App />)

    expect(screen.getByTestId('recovery-code-input')).toBeInTheDocument()
    expect(screen.queryByTestId('app-title')).not.toBeInTheDocument()
  })

  it('mounts the normal app shell on a regular launch (no recovery flag)', () => {
    render(<App />)

    expect(screen.getByTestId('app-title')).toBeInTheDocument()
    expect(screen.queryByTestId('recovery-code-input')).not.toBeInTheDocument()
  })

  it('shows the install wizard (not the main app) while onboarding is incomplete', async () => {
    mockAppShell({ acknowledged: false, recoveryIssued: false, corpusPhase: 'idle' })
    render(<App />)

    await waitFor(() => expect(screen.getByTestId('install-wizard')).toBeInTheDocument())
    // The main app surface is not mounted behind the wizard.
    expect(screen.queryByTestId('main-content')).toBeNull()
  })

  it('shows the main app (not the wizard) once all onboarding milestones are complete', async () => {
    mockAppShell({ acknowledged: true, recoveryIssued: true, corpusPhase: 'complete' })
    render(<App />)

    await waitFor(() => expect(screen.getByTestId('main-content')).toBeInTheDocument())
    expect(screen.getByTestId('disclaimer-banner')).toBeInTheDocument()
    expect(screen.queryByTestId('install-wizard')).toBeNull()
  })

  it('shows a recoverable, screen-reader-announced error (not an infinite loading spinner) when the mount-time signal read fails', async () => {
    ;(window as unknown as { appShell: unknown }).appShell = {
      ready: true,
      disclaimer: { get: vi.fn().mockRejectedValue(new Error('disk error')), acknowledge: vi.fn() },
      install: { detectHardware: vi.fn().mockResolvedValue(REPORT), verifyModel: vi.fn() },
      corpus: { getState: vi.fn().mockResolvedValue({ phase: 'idle', lastUpdatedAt: null }), start: vi.fn(), retry: vi.fn(), onProgress: vi.fn(() => () => {}) },
      recovery: { status: vi.fn().mockResolvedValue({ issued: false }), issue: vi.fn(), submit: vi.fn(), unlock: vi.fn() },
      matter: { create: vi.fn(), list: vi.fn().mockResolvedValue([]), delete: vi.fn() },
      errorLog: { reportError: vi.fn(), createReport: vi.fn() },
    }
    render(<App />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('다시 시도')
    expect(screen.queryByTestId('app-loading')).toBeNull()
    expect(screen.queryByTestId('install-wizard')).toBeNull()
  })
})

describe('App (research hero workflow mounts under the acknowledged gate)', () => {
  beforeEach(() => {
    mockAcknowledgedAppShell()
  })

  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('renders the research workspace and the persistent disclaimer banner once the disclaimer is acknowledged', async () => {
    render(<App />)

    // Gate resolves to acknowledged → the gated content (research workspace) mounts.
    await waitFor(() => expect(screen.getByTestId('research-workspace')).toBeInTheDocument())
    // Disclaimer banner is present exactly once on the answer screen (PRD-DISC-REQ-002).
    expect(screen.getAllByTestId('disclaimer-banner')).toHaveLength(1)
  })
})
