// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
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
