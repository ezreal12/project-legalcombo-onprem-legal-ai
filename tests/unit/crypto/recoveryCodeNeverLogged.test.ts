import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { KeyManager } from '../../../src/main/crypto/keyManager'
import { EnvelopeMetadataStore } from '../../../src/main/crypto/metadataStore'
import { SafeStorageKekProvider } from '../../../src/main/crypto/safeStorageKekProvider'
import {
  issueRecoveryCode,
  recoverDekWithCode,
} from '../../../src/main/crypto/recoveryService'
import { registerRecoveryIpc, type IpcHandleRegistrar } from '../../../src/main/ipc/recoveryIpc'
import {
  registerRecoveryUnlockIpc,
  type IpcHandleRegistrar as UnlockIpcHandleRegistrar,
} from '../../../src/main/ipc/recoveryUnlockIpc'
import {
  RECOVERY_ISSUE_CHANNEL,
  RECOVERY_SUBMIT_CHANNEL,
  RECOVERY_UNLOCK_CHANNEL,
} from '../../../src/shared/recoveryIpcChannels'

const osStore = {
  isEncryptionAvailable: () => true,
  encryptString: (s: string) => Buffer.from(`enc:${s}`, 'utf8'),
  decryptString: (b: Buffer) => b.toString('utf8').replace(/^enc:/, ''),
}

type Handler = (event: unknown, ...args: unknown[]) => unknown

function fakeIpc(): (IpcHandleRegistrar | UnlockIpcHandleRegistrar) & {
  invoke: (ch: string, ...a: unknown[]) => unknown
} {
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

let userDataDir: string
let logSpy: ReturnType<typeof vi.spyOn>
let errorSpy: ReturnType<typeof vi.spyOn>
let warnSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-nolog-'))
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  logSpy.mockRestore()
  errorSpy.mockRestore()
  warnSpy.mockRestore()
  rmSync(userDataDir, { recursive: true, force: true })
})

/** Every argument passed to console.log/error/warn across the test, flattened to strings. */
function allLoggedText(): string[] {
  return [...logSpy.mock.calls, ...errorSpy.mock.calls, ...warnSpy.mock.calls]
    .flat()
    .map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg)))
}

describe('the recovery code is never logged (acceptance #1: never persisted anywhere, incl. logs)', () => {
  it('issueRecoveryCode + a wrong-code recoverDekWithCode never pass the code to console.*', async () => {
    const km = new KeyManager(new EnvelopeMetadataStore(userDataDir), new SafeStorageKekProvider(osStore))
    const dek = await km.ensureDek()

    const code = await issueRecoveryCode(userDataDir, dek)
    await expect(
      recoverDekWithCode(userDataDir, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ'),
    ).rejects.toThrow()

    for (const text of allLoggedText()) {
      expect(text).not.toContain(code)
    }
  })

  it('RECOVERY_ISSUE_CHANNEL / RECOVERY_SUBMIT_CHANNEL never pass the code to console.* even on a wrong code', async () => {
    const km = new KeyManager(new EnvelopeMetadataStore(userDataDir), new SafeStorageKekProvider(osStore))
    const dek = await km.ensureDek()
    const ipc = fakeIpc()
    registerRecoveryIpc(ipc as IpcHandleRegistrar, { userDataDir, getDek: () => dek })

    const { code } = (await ipc.invoke(RECOVERY_ISSUE_CHANNEL)) as { code: string }
    await ipc.invoke(RECOVERY_SUBMIT_CHANNEL, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')
    await ipc.invoke(RECOVERY_SUBMIT_CHANNEL, 'not even a real code')

    for (const text of allLoggedText()) {
      expect(text).not.toContain(code)
    }
  })

  it('RECOVERY_UNLOCK_CHANNEL never passes the code to console.* on a wrong code', async () => {
    const km = new KeyManager(new EnvelopeMetadataStore(userDataDir), new SafeStorageKekProvider(osStore))
    const dek = await km.ensureDek()
    const code = await issueRecoveryCode(userDataDir, dek)

    const ipc = fakeIpc()
    registerRecoveryUnlockIpc(ipc as UnlockIpcHandleRegistrar, {
      recover: (enteredCode) => recoverDekWithCode(userDataDir, enteredCode).then(() => undefined),
    })

    await ipc.invoke(RECOVERY_UNLOCK_CHANNEL, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')

    for (const text of allLoggedText()) {
      expect(text).not.toContain(code)
    }
  })
})
