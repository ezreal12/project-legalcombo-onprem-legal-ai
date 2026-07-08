import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// index.ts runs its whenReady().then(...) handler as a top-level side effect
// on import, so both electron and ./bootstrap must be mocked before that
// import happens. vi.hoisted lets the mock factories share these spies.
const electronMock = vi.hoisted(() => {
  const browserWindowCtor = vi.fn()
  return {
    app: {
      whenReady: vi.fn(() => Promise.resolve()),
      quit: vi.fn(),
      on: vi.fn(),
      // TASK-005: the pre-bootstrap error logger reads these before bootstrap() runs.
      // getPath is re-stubbed per test (see beforeEach) to point at an isolated,
      // per-test temp directory — NOT the shared OS tmpdir — so the real ErrorLogger's
      // real mkdirSync/appendFileSync writes here stay hermetic and are cleaned up in
      // afterEach instead of leaking a real error.log into a machine-wide directory.
      getVersion: vi.fn(() => '0.0.0-test'),
      getPath: vi.fn(),
    },
    dialog: { showErrorBox: vi.fn() },
    shell: { showItemInFolder: vi.fn() },
    BrowserWindow: Object.assign(
      browserWindowCtor,
      { getAllWindows: vi.fn(() => []) },
    ),
  }
})

const bootstrapMock = vi.hoisted(() => ({
  bootstrap: vi.fn(),
}))

vi.mock('electron', () => electronMock)
vi.mock('../../src/main/bootstrap', () => bootstrapMock)

describe('main/index.ts fail-closed wiring', () => {
  let userDataDir: string

  beforeEach(() => {
    vi.resetModules()
    userDataDir = mkdtempSync(join(tmpdir(), 'lc-main-index-test-'))
    electronMock.app.whenReady.mockReturnValue(Promise.resolve())
    electronMock.app.quit.mockClear()
    electronMock.app.on.mockClear()
    electronMock.app.getPath.mockReset()
    electronMock.app.getPath.mockImplementation(() => userDataDir)
    electronMock.dialog.showErrorBox.mockClear()
    electronMock.BrowserWindow.mockClear()
    bootstrapMock.bootstrap.mockReset()
  })

  afterEach(() => {
    rmSync(userDataDir, { recursive: true, force: true })
  })

  it('never constructs a window and fails closed when bootstrap() rejects', async () => {
    bootstrapMock.bootstrap.mockRejectedValue(new Error('encryption core init failed'))

    await import('../../src/main/index')

    await vi.waitFor(() => {
      expect(electronMock.dialog.showErrorBox).toHaveBeenCalledTimes(1)
    })

    expect(electronMock.app.quit).toHaveBeenCalledTimes(1)
    expect(electronMock.BrowserWindow).not.toHaveBeenCalled()
  })
})
