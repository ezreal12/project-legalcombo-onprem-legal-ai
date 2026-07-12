import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RECOVERY_UNLOCK_CHANNEL, RECOVERY_STATUS_CHANNEL } from '../../src/shared/recoveryIpcChannels'
import { MATTER_CREATE_CHANNEL } from '../../src/shared/matterIpcChannels'
import { AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL } from '../../src/shared/auditCheckpointIpcChannels'
import { AUDIT_SEARCH_CHANNEL } from '../../src/shared/auditSearchIpcChannels'
import { AUDIT_EXPORT_CHANNEL } from '../../src/shared/auditExportIpcChannels'

// index.ts runs its whenReady().then(...) handler as a top-level side effect
// on import, so electron, ./bootstrap, and ./crypto/recoveryService must all be
// mocked before that import happens. vi.hoisted lets the mock factories share
// these spies.
const electronMock = vi.hoisted(() => {
  const windows: Array<{
    on: ReturnType<typeof vi.fn>
    show: ReturnType<typeof vi.fn>
    close: ReturnType<typeof vi.fn>
    loadURL: ReturnType<typeof vi.fn>
    loadFile: ReturnType<typeof vi.fn>
  }> = []
  const browserWindowCtor = vi.fn(() => {
    const win = {
      on: vi.fn(),
      show: vi.fn(),
      close: vi.fn(),
      loadURL: vi.fn(() => Promise.resolve()),
      loadFile: vi.fn(() => Promise.resolve()),
    }
    windows.push(win)
    return win
  })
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
      // TASK-019: the audit-export PDF's Korean font is resolved relative to
      // the app root in dev (see `resolveAuditFontPath`).
      getAppPath: vi.fn(() => '/repo'),
      isPackaged: false,
    },
    dialog: { showErrorBox: vi.fn() },
    shell: { showItemInFolder: vi.fn() },
    ipcMain: { handle: vi.fn(), removeHandler: vi.fn(), on: vi.fn() },
    BrowserWindow: Object.assign(
      browserWindowCtor,
      { getAllWindows: vi.fn(() => []) },
    ),
    windows,
  }
})

const bootstrapMock = vi.hoisted(() => {
  class RecoveryStoreError extends Error {
    constructor(message: string, options?: { cause?: unknown }) {
      super(message)
      this.name = 'RecoveryStoreError'
      if (options?.cause !== undefined) this.cause = options.cause
    }
  }
  return {
    bootstrap: vi.fn(),
    recoverEncryptionCore: vi.fn(),
    RecoveryStoreError,
  }
})

const recoveryServiceMock = vi.hoisted(() => ({
  isRecoveryIssued: vi.fn(),
}))

vi.mock('electron', () => electronMock)
vi.mock('../../src/main/bootstrap', () => bootstrapMock)
vi.mock('../../src/main/crypto/recoveryService', () => recoveryServiceMock)

describe('main/index.ts boot-time recovery + fail-closed wiring', () => {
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
    electronMock.ipcMain.handle.mockClear()
    electronMock.ipcMain.removeHandler.mockClear()
    electronMock.BrowserWindow.mockClear()
    electronMock.windows.length = 0
    bootstrapMock.bootstrap.mockReset()
    bootstrapMock.recoverEncryptionCore.mockReset()
    recoveryServiceMock.isRecoveryIssued.mockReset()
  })

  afterEach(() => {
    rmSync(userDataDir, { recursive: true, force: true })
  })

  it('on a normal boot, registers the matter CRUD IPC and opens the main window (TASK-020 wiring)', async () => {
    bootstrapMock.bootstrap.mockResolvedValue({ db: {}, dek: Buffer.alloc(32, 7) })

    await import('../../src/main/index')

    await vi.waitFor(() => {
      expect(electronMock.BrowserWindow).toHaveBeenCalledTimes(1)
    })

    const registeredChannels = electronMock.ipcMain.handle.mock.calls.map(([channel]) => channel)
    expect(registeredChannels).toContain(MATTER_CREATE_CHANNEL)
    expect(electronMock.dialog.showErrorBox).not.toHaveBeenCalled()
    expect(electronMock.app.quit).not.toHaveBeenCalled()
  })

  it('on a normal boot, wires the checkpoint scheduler (before-quit) and exposes the checkpoint public-key IPC (TASK-018 wiring)', async () => {
    const checkpointSigner = {
      pubkeyId: 'abc123',
      publicKeyPem: '-----BEGIN PUBLIC KEY-----\nfake\n-----END PUBLIC KEY-----',
      sign: () => 'sig',
    }
    bootstrapMock.bootstrap.mockResolvedValue({ db: {}, dek: Buffer.alloc(32, 7), checkpointSigner })

    await import('../../src/main/index')

    await vi.waitFor(() => {
      expect(electronMock.BrowserWindow).toHaveBeenCalledTimes(1)
    })

    const registeredChannels = electronMock.ipcMain.handle.mock.calls.map(([channel]) => channel)
    expect(registeredChannels).toContain(AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL)
    // TASK-019: the audit search + export IPC surface is registered alongside
    // the checkpoint public-key IPC.
    expect(registeredChannels).toContain(AUDIT_SEARCH_CHANNEL)
    expect(registeredChannels).toContain(AUDIT_EXPORT_CHANNEL)

    const registeredAppEvents = electronMock.app.on.mock.calls.map(([event]) => event)
    expect(registeredAppEvents).toContain('before-quit')
  })

  it('never constructs a window and fails closed when bootstrap() rejects and no recovery code was ever issued', async () => {
    bootstrapMock.bootstrap.mockRejectedValue(new Error('encryption core init failed'))
    recoveryServiceMock.isRecoveryIssued.mockReturnValue(false)

    await import('../../src/main/index')

    await vi.waitFor(() => {
      expect(electronMock.dialog.showErrorBox).toHaveBeenCalledTimes(1)
    })

    expect(electronMock.app.quit).toHaveBeenCalledTimes(1)
    expect(electronMock.BrowserWindow).not.toHaveBeenCalled()
  })

  it('routes into the recovery-code entry screen instead of quitting when a recovery code was issued (AC#2)', async () => {
    bootstrapMock.bootstrap.mockRejectedValue(new Error('KEK slot unavailable'))
    recoveryServiceMock.isRecoveryIssued.mockReturnValue(true)

    await import('../../src/main/index')

    await vi.waitFor(() => {
      expect(electronMock.BrowserWindow).toHaveBeenCalledTimes(1)
    })

    expect(electronMock.dialog.showErrorBox).not.toHaveBeenCalled()
    expect(electronMock.app.quit).not.toHaveBeenCalled()

    // The recovery window loads the renderer flagged into disaster-recovery mode.
    const recoveryWin = electronMock.windows[0]
    expect(recoveryWin.loadFile).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ query: expect.objectContaining({ recovery: '1' }) }),
    )

    // The unlock channel handler is registered so the renderer can submit a code.
    const registeredChannels = electronMock.ipcMain.handle.mock.calls.map(([channel]) => channel)
    expect(registeredChannels).toContain(RECOVERY_UNLOCK_CHANNEL)
  })

  it('a correct recovery code resumes the app into a running encryption core and closes the recovery window (AC#2)', async () => {
    bootstrapMock.bootstrap.mockRejectedValue(new Error('KEK slot unavailable'))
    recoveryServiceMock.isRecoveryIssued.mockReturnValue(true)
    bootstrapMock.recoverEncryptionCore.mockResolvedValue({
      db: {},
      dek: Buffer.alloc(32, 7),
    })

    await import('../../src/main/index')
    await vi.waitFor(() => {
      expect(electronMock.BrowserWindow).toHaveBeenCalledTimes(1)
    })

    const recoveryWin = electronMock.windows[0]
    const unlockHandler = electronMock.ipcMain.handle.mock.calls.find(
      ([channel]) => channel === RECOVERY_UNLOCK_CHANNEL,
    )?.[1] as (event: unknown, ...args: unknown[]) => Promise<{ ok: boolean }>

    const result = await unlockHandler({}, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')

    expect(bootstrapMock.recoverEncryptionCore).toHaveBeenCalledWith(
      userDataDir,
      'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01',
    )
    expect(result).toEqual({ ok: true })
    // App resumed: a second (main) window was created and the recovery window closed.
    expect(electronMock.BrowserWindow).toHaveBeenCalledTimes(2)
    expect(recoveryWin.close).toHaveBeenCalledTimes(1)
  })

  it('tears down the unlock handler once recovery succeeds, so it cannot be used as a standing oracle for the rest of the process', async () => {
    bootstrapMock.bootstrap.mockRejectedValue(new Error('KEK slot unavailable'))
    recoveryServiceMock.isRecoveryIssued.mockReturnValue(true)
    bootstrapMock.recoverEncryptionCore.mockResolvedValue({
      db: {},
      dek: Buffer.alloc(32, 7),
    })

    await import('../../src/main/index')
    await vi.waitFor(() => {
      expect(electronMock.BrowserWindow).toHaveBeenCalledTimes(1)
    })

    const unlockHandler = electronMock.ipcMain.handle.mock.calls.find(
      ([channel]) => channel === RECOVERY_UNLOCK_CHANNEL,
    )?.[1] as (event: unknown, ...args: unknown[]) => Promise<{ ok: boolean }>

    await unlockHandler({}, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')

    expect(electronMock.ipcMain.removeHandler).toHaveBeenCalledWith(RECOVERY_UNLOCK_CHANNEL)
  })

  it('is idempotent against a replayed unlock call: does not re-register the recovery IPC channels and scrubs the unused DEK', async () => {
    bootstrapMock.bootstrap.mockRejectedValue(new Error('KEK slot unavailable'))
    recoveryServiceMock.isRecoveryIssued.mockReturnValue(true)
    const secondDek = Buffer.alloc(32, 9)
    bootstrapMock.recoverEncryptionCore
      .mockResolvedValueOnce({ db: {}, dek: Buffer.alloc(32, 7) })
      .mockResolvedValueOnce({ db: {}, dek: secondDek })

    await import('../../src/main/index')
    await vi.waitFor(() => {
      expect(electronMock.BrowserWindow).toHaveBeenCalledTimes(1)
    })

    // Retain a direct reference to the handler to simulate a stray/replayed
    // renderer call racing the teardown (e.g. an in-flight invoke queued
    // before removeHandler took effect).
    const unlockHandler = electronMock.ipcMain.handle.mock.calls.find(
      ([channel]) => channel === RECOVERY_UNLOCK_CHANNEL,
    )?.[1] as (event: unknown, ...args: unknown[]) => Promise<{ ok: boolean }>

    await unlockHandler({}, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')
    const statusRegistrationsAfterFirst = electronMock.ipcMain.handle.mock.calls.filter(
      ([channel]) => channel === RECOVERY_STATUS_CHANNEL,
    ).length
    expect(statusRegistrationsAfterFirst).toBe(1)

    // A second invocation must not crash the process (Electron's real
    // ipcMain.handle() throws synchronously on a second registration of the
    // same channel) and must not leave the second, unused DEK un-zeroed.
    const secondResult = await unlockHandler({}, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')

    expect(secondResult).toEqual({ ok: true })
    const statusRegistrationsAfterSecond = electronMock.ipcMain.handle.mock.calls.filter(
      ([channel]) => channel === RECOVERY_STATUS_CHANNEL,
    ).length
    expect(statusRegistrationsAfterSecond).toBe(1)
    expect(secondDek.every((byte) => byte === 0)).toBe(true)
  })

  it('scrubs the recovered DEK if resuming the app after a correct code fails for any other reason', async () => {
    bootstrapMock.bootstrap.mockRejectedValue(new Error('KEK slot unavailable'))
    recoveryServiceMock.isRecoveryIssued.mockReturnValue(true)
    const dek = Buffer.alloc(32, 7)
    bootstrapMock.recoverEncryptionCore.mockResolvedValue({ db: {}, dek })

    await import('../../src/main/index')
    await vi.waitFor(() => {
      expect(electronMock.BrowserWindow).toHaveBeenCalledTimes(1)
    })

    const unlockHandler = electronMock.ipcMain.handle.mock.calls.find(
      ([channel]) => channel === RECOVERY_UNLOCK_CHANNEL,
    )?.[1] as (event: unknown, ...args: unknown[]) => Promise<{ ok: boolean; error?: string }>

    // Resuming the app after a correct code fails for an unrelated reason
    // (e.g. constructing the main window blows up).
    electronMock.BrowserWindow.mockImplementationOnce(() => {
      throw new Error('window construction failed')
    })

    const result = await unlockHandler({}, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')

    expect(result.ok).toBe(false)
    expect(dek.every((byte) => byte === 0)).toBe(true)
    // The raw startApp() failure must never reach the renderer verbatim (it can
    // carry internal details, e.g. filesystem paths) - only a generic message.
    expect(result.error).toBe('Recovery failed while resuming the app. Please contact support.')
    expect(result.error).not.toMatch(/window construction failed/)
  })
})
