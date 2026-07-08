import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  isRecoveryIssued,
  issueRecoveryCode,
  recoverDekWithCode,
} from '../../../src/main/crypto/recoveryService'
import { KeyManager } from '../../../src/main/crypto/keyManager'
import { EnvelopeMetadataStore } from '../../../src/main/crypto/metadataStore'
import { SafeStorageKekProvider } from '../../../src/main/crypto/safeStorageKekProvider'
import { normalizeRecoveryCode } from '../../../src/main/crypto/recoveryCode'

const osStore = {
  isEncryptionAvailable: () => true,
  encryptString: (s: string) => Buffer.from(`enc:${s}`, 'utf8'),
  decryptString: (b: Buffer) => b.toString('utf8').replace(/^enc:/, ''),
}

let userDataDir: string

/** Bring up an initialized envelope (slot ①) and return the live DEK. */
async function initCore(): Promise<Buffer> {
  const km = new KeyManager(new EnvelopeMetadataStore(userDataDir), new SafeStorageKekProvider(osStore))
  return km.ensureDek()
}

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-recsvc-'))
})

afterEach(() => {
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('recoveryService', () => {
  it('reports recovery as not issued before issuance and issued afterwards', async () => {
    const dek = await initCore()
    expect(isRecoveryIssued(userDataDir)).toBe(false)

    await issueRecoveryCode(userDataDir, dek)

    expect(isRecoveryIssued(userDataDir)).toBe(true)
  })

  it('issues a well-formed display code that recovers the exact DEK', async () => {
    const dek = await initCore()

    const code = await issueRecoveryCode(userDataDir, dek)

    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$/)
    const recovered = await recoverDekWithCode(userDataDir, code)
    expect(recovered.equals(dek)).toBe(true)
  })

  it('recovers using a messily transcribed code (lowercase, extra spaces)', async () => {
    const dek = await initCore()
    const code = await issueRecoveryCode(userDataDir, dek)

    const recovered = await recoverDekWithCode(userDataDir, `  ${code.toLowerCase()} `)

    expect(recovered.equals(dek)).toBe(true)
  })

  it('rejects a wrong code with a clear error', async () => {
    const dek = await initCore()
    await issueRecoveryCode(userDataDir, dek)

    await expect(recoverDekWithCode(userDataDir, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')).rejects.toThrow(
      /recovery code|incorrect/i,
    )
  })

  it('rejects a malformed code with a clear error before attempting recovery', async () => {
    const dek = await initCore()
    await issueRecoveryCode(userDataDir, dek)

    await expect(recoverDekWithCode(userDataDir, 'nope')).rejects.toThrow(/length|character|24/i)
  })
})

describe('KeyManager recovery-only construction', () => {
  it('supports construction without a slot-① KEK for recovery, but ensureDek then fails clearly', async () => {
    const km = new KeyManager(new EnvelopeMetadataStore(userDataDir))
    await expect(km.ensureDek()).rejects.toThrow(/os-credential-store|slot|unavailable/i)
  })

  it('does not persist the plaintext code anywhere (normalized form absent from envelope)', async () => {
    const dek = await initCore()
    const code = await issueRecoveryCode(userDataDir, dek)
    const envelopeText = new EnvelopeMetadataStore(userDataDir)
    // read raw file bytes
    const raw = JSON.stringify(envelopeText.load())
    expect(raw).not.toContain(normalizeRecoveryCode(code))
    expect(raw).not.toContain(code)
  })
})
