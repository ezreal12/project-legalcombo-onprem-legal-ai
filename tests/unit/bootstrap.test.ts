import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  initializeEncryptionCore,
  bootstrap,
  recoverEncryptionCore,
  RecoveryStoreError,
} from '../../src/main/bootstrap'
import { closeAll } from '../../src/main/db/sqlcipher'
import type { SafeStorageLike } from '../../src/main/crypto/safeStorageKekProvider'
import { issueRecoveryCode } from '../../src/main/crypto/recoveryService'

/** Reversible fake OS credential store (no Electron). */
function fakeSafeStorage(available = true): SafeStorageLike {
  return {
    isEncryptionAvailable: () => available,
    encryptString: (s: string) => Buffer.from(`enc:${s}`, 'utf8'),
    decryptString: (b: Buffer) => b.toString('utf8').replace(/^enc:/, ''),
  }
}

// `bootstrap()` dynamically `import('electron')`s — mock that module so the
// fail-closed error path is exercised without a real Electron runtime.
const electronMock = vi.hoisted(() => ({
  app: { getPath: vi.fn((): string => '') },
  safeStorage: {
    isEncryptionAvailable: (): boolean => true,
    encryptString: (s: string) => Buffer.from(`enc:${s}`, 'utf8'),
    decryptString: (b: Buffer) => b.toString('utf8').replace(/^enc:/, ''),
  },
}))

vi.mock('electron', () => electronMock)

let userDataDir: string

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-boot-'))
})

afterEach(() => {
  closeAll()
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('initializeEncryptionCore', () => {
  it('first run: creates the envelope and a migrated, encrypted audit DB (acceptance #1, #3)', async () => {
    const { db, dek } = await initializeEncryptionCore({
      userDataDir,
      safeStorage: fakeSafeStorage(),
    })

    expect(dek.length).toBe(32)
    expect(existsSync(join(userDataDir, 'envelope.json'))).toBe(true)
    expect(existsSync(join(userDataDir, 'audit.db'))).toBe(true)
    // audit_log exists (migrations ran) and accepts an append
    expect(() =>
      db.prepare(
        `INSERT INTO audit_log (user_id, timestamp, query_text, retrieved_sources, response_text, prev_hash, entry_hash)
         VALUES ('u','2026-07-07T00:00:00Z','q','[]','r','p','h')`,
      ).run(),
    ).not.toThrow()
  })

  it('restart: reuses the same DEK with no new envelope slot (acceptance #2)', async () => {
    const first = await initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage() })
    const firstDek = Buffer.from(first.dek)
    closeAll()

    const second = await initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage() })

    expect(second.dek.equals(firstDek)).toBe(true)
    // migrations remain idempotent on restart (audit_log still queryable)
    expect(() => second.db.prepare('SELECT COUNT(*) FROM audit_log').get()).not.toThrow()
  })

  it('propagates failure when the OS credential store is unavailable', async () => {
    await expect(
      initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage(false) }),
    ).rejects.toThrow(/unavailable/i)
  })

  it('first run: also brings a checkpoint signer online (TASK-018)', async () => {
    const { checkpointSigner } = await initializeEncryptionCore({
      userDataDir,
      safeStorage: fakeSafeStorage(),
    })

    expect(checkpointSigner.pubkeyId).toMatch(/^[0-9a-f]{64}$/)
    expect(checkpointSigner.publicKeyPem).toMatch(/-----BEGIN PUBLIC KEY-----/)
    expect(existsSync(join(userDataDir, 'checkpoint-key.json'))).toBe(true)
  })

  it('restart: reuses the same checkpoint signing key (same pubkeyId)', async () => {
    const first = await initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage() })
    closeAll()

    const second = await initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage() })

    expect(second.checkpointSigner.pubkeyId).toBe(first.checkpointSigner.pubkeyId)
  })
})

describe('recoverEncryptionCore (disaster recovery: OS credential store lost)', () => {
  it('unwraps the DEK with the recovery code alone and brings up a usable, migrated encryption core (acceptance #2)', async () => {
    // Slot ① is established normally, then a recovery-code slot ② is issued
    // against the live DEK — mirroring first-run setup + code issuance.
    const first = await initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage() })
    const code = await issueRecoveryCode(userDataDir, first.dek)
    closeAll()

    // Slot ① (OS credential store) is now lost/unavailable; only the code remains.
    const recovered = await recoverEncryptionCore(userDataDir, code)

    expect(recovered.dek.equals(first.dek)).toBe(true)
    // The checkpoint signer is reused (loaded from disk), not regenerated.
    expect(recovered.checkpointSigner.pubkeyId).toBe(first.checkpointSigner.pubkeyId)
    // The recovered core is a real, usable, migrated DB connection — not just a
    // proof that unwrap works.
    expect(() =>
      recovered.db.prepare(
        `INSERT INTO audit_log (user_id, timestamp, query_text, retrieved_sources, response_text, prev_hash, entry_hash)
         VALUES ('u','2026-07-07T00:00:00Z','q','[]','r','p','h')`,
      ).run(),
    ).not.toThrow()
  })

  it('rejects a wrong recovery code with a clear error rather than silently returning garbage', async () => {
    const first = await initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage() })
    await issueRecoveryCode(userDataDir, first.dek)
    closeAll()

    await expect(
      recoverEncryptionCore(userDataDir, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ'),
    ).rejects.toThrow(/recovery code|incorrect/i)
  })

  it('wraps a downstream store/migration failure (correct code) in a distinct RecoveryStoreError, preserving the original as `cause`', async () => {
    const first = await initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage() })
    const code = await issueRecoveryCode(userDataDir, first.dek)
    closeAll()
    // Make the audit DB path unopenable so getAuditDb() fails downstream of a
    // *correct* code unwrap, simulating a corrupted store / migration error
    // rather than a bad code.
    rmSync(join(userDataDir, 'audit.db'), { force: true })
    mkdirSync(join(userDataDir, 'audit.db'))

    const failure = await recoverEncryptionCore(userDataDir, code).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(RecoveryStoreError)
    expect((failure as RecoveryStoreError).cause).toBeDefined()
  })

  it('still recovers when the persisted checkpoint signing key cannot be decrypted by the current OS keyring (genuine slot ① loss)', async () => {
    // Slot ① is established, a recovery-code slot ② is issued, and a
    // checkpoint signing key is persisted (encrypted under the ORIGINAL
    // safeStorage keyring) — mirroring an app that ran normally before disaster.
    const first = await initializeEncryptionCore({ userDataDir, safeStorage: fakeSafeStorage() })
    const code = await issueRecoveryCode(userDataDir, first.dek)
    const originalPubkeyId = first.checkpointSigner.pubkeyId
    closeAll()

    const originalElectronSafeStorage = electronMock.safeStorage
    try {
      // Genuine DR-004 slot ① loss: a new machine / restored OS profile with a
      // fresh, AVAILABLE safeStorage keyring, but the preserved userData
      // directory (and its checkpoint-key.json) was encrypted under the OLD
      // keyring, so decrypting it fails even though the recovery code is correct.
      electronMock.safeStorage = {
        isEncryptionAvailable: () => true,
        encryptString: (s: string) => Buffer.from(`enc2:${s}`, 'utf8'),
        decryptString: () => {
          throw new Error('decryption failed: key not found in new OS keyring')
        },
      }

      const recovered = await recoverEncryptionCore(userDataDir, code)

      expect(recovered.dek.equals(first.dek)).toBe(true)
      // Checkpoint continuity is sacrificed (a fresh keypair is generated)
      // rather than denying access to correctly-recovered legal data.
      expect(recovered.checkpointSigner.pubkeyId).not.toBe(originalPubkeyId)
      expect(() =>
        recovered.db.prepare(
          `INSERT INTO audit_log (user_id, timestamp, query_text, retrieved_sources, response_text, prev_hash, entry_hash)
           VALUES ('u','2026-07-07T00:00:00Z','q','[]','r','p','h')`,
        ).run(),
      ).not.toThrow()
    } finally {
      electronMock.safeStorage = originalElectronSafeStorage
    }
  })
})

describe('bootstrap (fail-closed main-process entry point)', () => {
  let bootDir: string

  beforeEach(() => {
    bootDir = mkdtempSync(join(tmpdir(), 'lc-bootstrap-'))
    electronMock.app.getPath = vi.fn(() => bootDir)
    electronMock.safeStorage = fakeSafeStorage()
  })

  afterEach(() => {
    closeAll()
    rmSync(bootDir, { recursive: true, force: true })
  })

  it('initializes the encryption core against the injected Electron app/safeStorage', async () => {
    const core = await bootstrap()

    expect(core.dek.length).toBe(32)
    expect(existsSync(join(bootDir, 'envelope.json'))).toBe(true)
  })

  it('propagates (does not swallow) an initialization failure, so the caller must fail closed', async () => {
    electronMock.safeStorage = fakeSafeStorage(false)

    await expect(bootstrap()).rejects.toThrow(/unavailable/i)
  })
})
