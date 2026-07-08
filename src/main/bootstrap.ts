import type { Database as DatabaseType } from 'better-sqlite3'
import { EnvelopeMetadataStore } from './crypto/metadataStore'
import { KeyManager } from './crypto/keyManager'
import { SafeStorageKekProvider, type SafeStorageLike } from './crypto/safeStorageKekProvider'
import { recoverDekWithCode } from './crypto/recoveryService'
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

  return { db, dek }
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
 */
export async function recoverEncryptionCore(
  userDataDir: string,
  recoveryCode: string,
): Promise<EncryptionCore> {
  const dek = await recoverDekWithCode(userDataDir, recoveryCode)
  try {
    const db = getAuditDb({ userDataDir, rawKey: dek })
    runMigrations(db)
    return { db, dek }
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
