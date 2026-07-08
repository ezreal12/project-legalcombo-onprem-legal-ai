// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { App } from '../../../src/renderer/src/App'

function mockAppShell(): void {
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    disclaimer: { get: vi.fn().mockResolvedValue({ acknowledged: false }), acknowledge: vi.fn() },
    recovery: {
      status: vi.fn().mockResolvedValue({ issued: true }),
      issue: vi.fn(),
      submit: vi.fn(),
      unlock: vi.fn(),
    },
  }
}

/** Full appShell for an ACKNOWLEDGED first-run, so every gated child mounts without throwing. */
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
    install: { detectHardware: vi.fn().mockResolvedValue({}) },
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

  it('mounts the disaster-recovery screen (not the normal disclaimer-gated app) when ?recovery=1', () => {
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
