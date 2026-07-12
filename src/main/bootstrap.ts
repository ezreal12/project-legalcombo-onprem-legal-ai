import type { Database as DatabaseType } from 'better-sqlite3'
import { EnvelopeMetadataStore } from './crypto/metadataStore'
import { KeyManager } from './crypto/keyManager'
import { SafeStorageKekProvider, type SafeStorageLike } from './crypto/safeStorageKekProvider'
import { recoverDekWithCode } from './crypto/recoveryService'
import { CheckpointKeyFileStore, ensureCheckpointSigner, type CheckpointSigner } from './crypto/checkpointKeyStore'
import { getAuditDb } from './db/sqlcipher'
import { runMigrations } from './db/migrate'

export interface EncryptionCoreDeps {
  /** Directory holding the envelope + encrypted stores (Electron `userData`). */
  userDataDir: string
  /** OS credential store (Electron `safeStorage`), injected for testability. */
  safeStorage: SafeStorageLike
}

export interface EncryptionCore {
  db: DatabaseType
  /** The raw DEK, held only for as long as the process needs it. */
  dek: Buffer
  /**
   * Ed25519 signer for audit-log checkpoints (TASK-018 / DR-005). Its private
   * key is stored encrypted-at-rest via the same `safeStorage` seam as KEK
   * slot ①; safeStorage availability is already a hard precondition for DEK
   * bootstrap here, so bringing this online adds no new failure mode.
   */
  checkpointSigner: CheckpointSigner
}

/**
 * Raised by {@link recoverEncryptionCore} when the recovery code itself was
 * correct (the DEK unwrapped successfully) but bringing up the encrypted
 * store afterwards failed (e.g. a SQLCipher open error or a migration
 * failure). Kept distinct from the user-safe "malformed / incorrect code"
 * errors thrown by {@link recoverDekWithCode} so callers (the unlock IPC
 * handler) can show a generic message for this case instead of forwarding
 * internal details — such as filesystem paths — to the renderer.
 */
export class RecoveryStoreError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message)
    this.name = 'RecoveryStoreError'
    if (options?.cause !== undefined) this.cause = options.cause
  }
}

/**
 * Bring the DR-004 encryption core online:
 *   1. ensure a DEK exists (generate+wrap on first run, unwrap on restart),
 *   2. open the SQLCipher audit store with that DEK as the RAW key,
 *   3. run schema migrations (audit-log store).
 *
 * Pure of Electron imports — the real `safeStorage` / `userData` are injected by
 * {@link bootstrap}, so this whole flow is unit-testable under Node.
 */
export async function initializeEncryptionCore(
  deps: EncryptionCoreDeps,
): Promise<EncryptionCore> {
  const store = new EnvelopeMetadataStore(deps.userDataDir)
  const kek = new SafeStorageKekProvider(deps.safeStorage)
  const dek = await new KeyManager(store, kek).ensureDek()

  const db = getAuditDb({ userDataDir: deps.userDataDir, rawKey: dek })
  runMigrations(db)

  const checkpointSigner = ensureCheckpointSigner(
    new CheckpointKeyFileStore(deps.userDataDir),
    deps.safeStorage,
  )

  return { db, dek, checkpointSigner }
}

/**
 * Disaster recovery (DR-004 slot ②): bring the SAME encryption core online using
 * only a user-entered recovery code, for the case where slot ① (the OS
 * credential store) is unavailable/lost and {@link initializeEncryptionCore}
 * cannot proceed. Unlike the IPC-level "confirm you saved it" check performed
 * during first-run setup, this does not discard the recovered DEK: it opens the
 * SQLCipher audit store with it and runs migrations, so the caller gets back a
 * fully usable {@link EncryptionCore} — not just proof that unwrap works.
 *
 * Throws the same clear, user-safe errors as {@link recoverDekWithCode}
 * (malformed / incorrect code) so the caller can surface them to the user and
 * let them retry rather than crashing.
 *
 * Also brings the checkpoint signer (TASK-018) online, resolving `safeStorage`
 * lazily via `import('electron')` (same pattern as {@link bootstrap}) so this
 * stays unit-testable without a real Electron runtime. The checkpoint
 * signing key is loaded from disk if it already exists (the common case: a
 * DR-004 recovery happens on an app that has run before) or generated fresh
 * otherwise — either way this is treated as part of "opening the encrypted
 * store", not the code-verification step, so its failures are wrapped the
 * same way.
 *
 * Checkpoint-signer bring-up does NOT gate this recovery, though: it is
 * called with `regenerateOnDecryptFailure: true` so that a persisted
 * checkpoint key wrapped under a now-lost/replaced OS keyring (the realistic
 * DR-004 slot ② case — new machine or restored OS profile, preserved
 * `userData`) does not deny the user access to their own correctly-recovered
 * data. See {@link ensureCheckpointSigner}'s `regenerateOnDecryptFailure` doc.
 */
export async function recoverEncryptionCore(
  userDataDir: string,
  recoveryCode: string,
): Promise<EncryptionCore> {
  const dek = await recoverDekWithCode(userDataDir, recoveryCode)
  try {
    const db = getAuditDb({ userDataDir, rawKey: dek })
    runMigrations(db)
    const { safeStorage } = await import('electron')
    const checkpointSigner = ensureCheckpointSigner(
      new CheckpointKeyFileStore(userDataDir),
      safeStorage as unknown as SafeStorageLike,
      { regenerateOnDecryptFailure: true },
    )
    return { db, dek, checkpointSigner }
  } catch (error) {
    // The code was correct (we got past recoverDekWithCode) but opening the
    // store or migrating it failed. Wrap it so it's distinguishable from a
    // bad-code error by callers that need to avoid leaking internal details.
    throw new RecoveryStoreError(
      'Recovery code was correct, but opening the encrypted store failed.',
      { cause: error },
    )
  }
}

/**
 * Main-process entry point. Resolves Electron's `app`/`safeStorage` lazily (so
 * this module can be unit-tested without an Electron runtime) and initializes
 * the encryption core.
 *
 * FAILS CLOSED: any initialization failure — a corrupted/tampered envelope, an
 * unavailable KEK/OS credential store, a rejected SQLCipher key, a migration
 * error, or a native-ABI mismatch — is propagated to the caller rather than
 * swallowed. The DR-004 guarantee is "no verified encryption core, no app": the
 * caller (src/main/index.ts) MUST NOT open the main window if this rejects.
 */
export async function bootstrap(): Promise<EncryptionCore> {
  const { app, safeStorage } = await import('electron')
  return initializeEncryptionCore({
    userDataDir: app.getPath('userData'),
    safeStorage: safeStorage as unknown as SafeStorageLike,
  })
}
