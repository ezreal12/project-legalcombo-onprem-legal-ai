import { describe, it, expect, beforeEach, vi } from 'vitest'

// index.ts runs its whenReady().then(...) handler as a top-level side effect
// on import, so both electron and ./bootstrap must be mocked before that
// import happens. vi.hoisted lets the mock factories share these spies.
const electronMock = vi.hoisted(() => {
  const os = require('node:os') as typeof import('node:os')
  const browserWindowCtor = vi.fn()
  return {
    app: {
      whenReady: vi.fn(() => Promise.resolve()),
      quit: vi.fn(),
      on: vi.fn(),
      // TASK-005: the pre-bootstrap error logger reads these before bootstrap() runs.
      getVersion: vi.fn(() => '0.0.0-test'),
      getPath: vi.fn(() => os.tmpdir()),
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
  beforeEach(() => {
    vi.resetModules()
    electronMock.app.whenReady.mockReturnValue(Promise.resolve())
    electronMock.app.quit.mockClear()
    electronMock.app.on.mockClear()
    electronMock.dialog.showErrorBox.mockClear()
    electronMock.BrowserWindow.mockClear()
    bootstrapMock.bootstrap.mockReset()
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
