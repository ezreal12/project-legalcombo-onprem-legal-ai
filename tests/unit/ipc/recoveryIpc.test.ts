import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { registerRecoveryIpc, type IpcHandleRegistrar } from '../../../src/main/ipc/recoveryIpc'
import {
  RECOVERY_STATUS_CHANNEL,
  RECOVERY_ISSUE_CHANNEL,
  RECOVERY_SUBMIT_CHANNEL,
} from '../../../src/shared/recoveryIpcChannels'
import { KeyManager } from '../../../src/main/crypto/keyManager'
import { EnvelopeMetadataStore } from '../../../src/main/crypto/metadataStore'
import { SafeStorageKekProvider } from '../../../src/main/crypto/safeStorageKekProvider'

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

const osStore = {
  isEncryptionAvailable: () => true,
  encryptString: (s: string) => Buffer.from(`enc:${s}`, 'utf8'),
  decryptString: (b: Buffer) => b.toString('utf8').replace(/^enc:/, ''),
}

let userDataDir: string
let dek: Buffer

beforeEach(async () => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-recipc-'))
  dek = await new KeyManager(
    new EnvelopeMetadataStore(userDataDir),
    new SafeStorageKekProvider(osStore),
  ).ensureDek()
})

afterEach(() => {
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('registerRecoveryIpc', () => {
  it('status reports not-issued initially and issued after issuance', async () => {
    const ipc = fakeIpc()
    registerRecoveryIpc(ipc, { userDataDir, getDek: () => dek })

    expect(await ipc.invoke(RECOVERY_STATUS_CHANNEL)).toEqual({ issued: false })
    await ipc.invoke(RECOVERY_ISSUE_CHANNEL)
    expect(await ipc.invoke(RECOVERY_STATUS_CHANNEL)).toEqual({ issued: true })
  })

  it('issue returns a one-time display code that round-trips through submit', async () => {
    const ipc = fakeIpc()
    registerRecoveryIpc(ipc, { userDataDir, getDek: () => dek })

    const { code } = (await ipc.invoke(RECOVERY_ISSUE_CHANNEL)) as { code: string }
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$/)

    expect(await ipc.invoke(RECOVERY_SUBMIT_CHANNEL, code)).toEqual({ ok: true })
  })

  it('submit returns a clear error for a wrong code (does not throw across IPC)', async () => {
    const ipc = fakeIpc()
    registerRecoveryIpc(ipc, { userDataDir, getDek: () => dek })
    await ipc.invoke(RECOVERY_ISSUE_CHANNEL)

    const result = (await ipc.invoke(RECOVERY_SUBMIT_CHANNEL, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')) as {
      ok: boolean
      error?: string
    }
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/recovery code|incorrect/i)
  })

  it('submit returns a clear error for a malformed code', async () => {
    const ipc = fakeIpc()
    registerRecoveryIpc(ipc, { userDataDir, getDek: () => dek })
    await ipc.invoke(RECOVERY_ISSUE_CHANNEL)

    const result = (await ipc.invoke(RECOVERY_SUBMIT_CHANNEL, 'nope')) as {
      ok: boolean
      error?: string
    }
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/length|character|24/i)
  })
})
