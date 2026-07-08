import { describe, it, expect, vi } from 'vitest'
import {
  registerRecoveryUnlockIpc,
  type IpcHandleRegistrar,
} from '../../../src/main/ipc/recoveryUnlockIpc'
import { RECOVERY_UNLOCK_CHANNEL } from '../../../src/shared/recoveryIpcChannels'
import { RecoveryStoreError } from '../../../src/main/bootstrap'

type Handler = (event: unknown, ...args: unknown[]) => unknown

/** Fake ipcMain that records handlers so we can invoke them directly. */
function fakeIpc(): IpcHandleRegistrar & { invoke: (ch: string, ...a: unknown[]) => unknown } {
  const handlers = new Map<string, Handler>()
  return {
    handle: (channel, listener) => handlers.set(channel, listener as Handler),
    invoke: (channel, ...args) => {
      const h = handlers.get(channel)
      if (!h) throw new Error(`no handler for ${channel}`)
      return h({}, ...args)
    },
  }
}

describe('registerRecoveryUnlockIpc (boot-time disaster recovery)', () => {
  it('resolves ok and invokes the injected recover() with the entered code on success', async () => {
    const recover = vi.fn().mockResolvedValue(undefined)
    const ipc = fakeIpc()
    registerRecoveryUnlockIpc(ipc, { recover })

    const result = await ipc.invoke(RECOVERY_UNLOCK_CHANNEL, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')

    expect(recover).toHaveBeenCalledWith('ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')
    expect(result).toEqual({ ok: true })
  })

  it('returns a clear error (does not throw across IPC) when recover() rejects with a wrong code', async () => {
    const recover = vi.fn().mockRejectedValue(new Error('Incorrect recovery code'))
    const ipc = fakeIpc()
    registerRecoveryUnlockIpc(ipc, { recover })

    const result = (await ipc.invoke(RECOVERY_UNLOCK_CHANNEL, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')) as {
      ok: boolean
      error?: string
    }

    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/incorrect/i)
  })

  it('treats a missing/non-string argument as an empty code rather than throwing', async () => {
    const recover = vi.fn().mockRejectedValue(new Error('Malformed recovery code'))
    const ipc = fakeIpc()
    registerRecoveryUnlockIpc(ipc, { recover })

    const result = (await ipc.invoke(RECOVERY_UNLOCK_CHANNEL)) as { ok: boolean; error?: string }

    expect(recover).toHaveBeenCalledWith('')
    expect(result.ok).toBe(false)
  })

  it('returns a generic message (not the raw error) for a downstream store/migration failure, logging details internally', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const cause = new Error("unable to open database file '/home/user/.config/LegalCombo/audit.db'")
    const recover = vi.fn().mockRejectedValue(
      new RecoveryStoreError('Recovery code was correct, but opening the encrypted store failed.', {
        cause,
      }),
    )
    const ipc = fakeIpc()
    registerRecoveryUnlockIpc(ipc, { recover })

    const result = (await ipc.invoke(RECOVERY_UNLOCK_CHANNEL, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01')) as {
      ok: boolean
      error?: string
    }

    expect(result.ok).toBe(false)
    expect(result.error).not.toMatch(/audit\.db|\/home\/user/)
    expect(consoleErrorSpy).toHaveBeenCalled()

    consoleErrorSpy.mockRestore()
  })
})
