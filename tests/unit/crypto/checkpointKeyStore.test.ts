import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync, existsSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createPublicKey, verify } from 'node:crypto'
import { CheckpointKeyFileStore, ensureCheckpointSigner } from '../../../src/main/crypto/checkpointKeyStore'
import type { SafeStorageLike } from '../../../src/main/crypto/safeStorageKekProvider'

/** Reversible in-memory safeStorage stand-in, mirrors the fake used for KeyManager tests. */
function makeFakeSafeStorage(available = true): SafeStorageLike & {
  isEncryptionAvailable: ReturnType<typeof vi.fn>
} {
  return {
    isEncryptionAvailable: vi.fn().mockReturnValue(available),
    encryptString: (s: string) => Buffer.from(`enc:${s}`, 'utf8'),
    decryptString: (b: Buffer) => b.toString('utf8').replace(/^enc:/, ''),
  }
}

let baseDir: string
let store: CheckpointKeyFileStore

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-ckstore-'))
  store = new CheckpointKeyFileStore(baseDir)
})

afterEach(() => {
  rmSync(baseDir, { recursive: true, force: true })
})

describe('ensureCheckpointSigner', () => {
  it('first run: generates a signer, persists the key file mode 0o600, and returns a usable signer', () => {
    const safeStorage = makeFakeSafeStorage()

    const signer = ensureCheckpointSigner(store, safeStorage)

    expect(store.exists()).toBe(true)
    const mode = statSync(join(baseDir, 'checkpoint-key.json')).mode & 0o777
    expect(mode).toBe(0o600)
    expect(signer.pubkeyId).toMatch(/^[0-9a-f]{64}$/)
    expect(signer.publicKeyPem).toMatch(/-----BEGIN PUBLIC KEY-----/)

    const sig = signer.sign('canonical-payload')
    expect(typeof sig).toBe('string')
    expect(sig.length).toBeGreaterThan(0)
  })

  it('restart: loads the same signing key deterministically (same pubkeyId/PEM)', () => {
    const first = ensureCheckpointSigner(store, makeFakeSafeStorage())

    const secondStore = new CheckpointKeyFileStore(baseDir)
    const second = ensureCheckpointSigner(secondStore, makeFakeSafeStorage())

    expect(second.pubkeyId).toBe(first.pubkeyId)
    expect(second.publicKeyPem).toBe(first.publicKeyPem)
  })

  it('a signature produced after restart verifies against the original public key (proves the restart path reconstructs the identical private key, not just identical public metadata)', () => {
    const first = ensureCheckpointSigner(store, makeFakeSafeStorage())
    const secondStore = new CheckpointKeyFileStore(baseDir)
    const second = ensureCheckpointSigner(secondStore, makeFakeSafeStorage())

    const sig = second.sign('payload-after-restart')

    const publicKey = createPublicKey(first.publicKeyPem)
    expect(verify(null, Buffer.from('payload-after-restart'), publicKey, Buffer.from(sig, 'base64'))).toBe(
      true,
    )
  })

  it('throws when safeStorage is unavailable on first run', () => {
    const safeStorage = makeFakeSafeStorage(false)

    expect(() => ensureCheckpointSigner(store, safeStorage)).toThrow(/unavailable/i)
    expect(store.exists()).toBe(false)
  })

  it('exists() is false before first run and true after', () => {
    expect(store.exists()).toBe(false)
    ensureCheckpointSigner(store, makeFakeSafeStorage())
    expect(existsSync(join(baseDir, 'checkpoint-key.json'))).toBe(true)
  })
})
