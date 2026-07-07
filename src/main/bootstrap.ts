import type { Database as DatabaseType } from 'better-sqlite3'
import { EnvelopeMetadataStore } from './crypto/metadataStore'
import { KeyManager } from './crypto/keyManager'
import { SafeStorageKekProvider, type SafeStorageLike } from './crypto/safeStorageKekProvider'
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
