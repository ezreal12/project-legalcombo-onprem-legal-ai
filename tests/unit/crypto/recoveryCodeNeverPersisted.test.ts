import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { KeyManager } from '../../../src/main/crypto/keyManager'
import { EnvelopeMetadataStore } from '../../../src/main/crypto/metadataStore'
import { SafeStorageKekProvider } from '../../../src/main/crypto/safeStorageKekProvider'
import { RecoveryCodeKekProvider } from '../../../src/main/crypto/recoveryCodeKekProvider'
import {
  generateRecoveryCode,
  normalizeRecoveryCode,
} from '../../../src/main/crypto/recoveryCode'

const osStore = {
  isEncryptionAvailable: () => true,
  encryptString: (s: string) => Buffer.from(`enc:${s}`, 'utf8'),
  decryptString: (b: Buffer) => b.toString('utf8').replace(/^enc:/, ''),
}

/** Every regular file's raw bytes under a directory tree. */
function readAllFiles(dir: string): Buffer[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? readAllFiles(path) : [readFileSync(path)]
  })
}

let userDataDir: string

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-noplain-'))
})

afterEach(() => {
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('recovery code is never persisted in plaintext (acceptance #1)', () => {
  it('leaves no file under userData containing the code — display, normalized, or ascii bytes', async () => {
    const store = new EnvelopeMetadataStore(userDataDir)
    const km = new KeyManager(store, new SafeStorageKekProvider(osStore))
    const dek = await km.ensureDek()

    const code = generateRecoveryCode()
    await km.issueRecoverySlot(dek, new RecoveryCodeKekProvider(code))

    const normalized = normalizeRecoveryCode(code)
    const files = readAllFiles(userDataDir)
    expect(files.length).toBeGreaterThan(0) // sanity: the envelope really was written

    for (const contents of files) {
      const asString = contents.toString('binary')
      expect(asString).not.toContain(code) // display form (with hyphens)
      expect(asString).not.toContain(normalized) // hyphen-free payload
      expect(contents.includes(Buffer.from(code, 'utf8'))).toBe(false)
      expect(contents.includes(Buffer.from(normalized, 'utf8'))).toBe(false)
    }
  })
})
