import { join } from 'node:path'
import Database from 'better-sqlite3-multiple-ciphers'
import type { Database as DatabaseType } from 'better-sqlite3'
import { DEK_BYTE_LENGTH } from '../crypto/dek'
import { loadVecExtension } from './vec'

export interface OpenEncryptedDatabaseOptions {
  /** Filesystem path to the SQLite file. */
  path: string
  /** 32-byte raw Data Encryption Key. Used directly as the SQLCipher RAW key. */
  rawKey: Buffer
  /**
   * Opt-in: load the sqlite-vec extension after the key is set, enabling `vec0`
   * virtual tables (matter/case-law vector indexing). Off by default so the
   * audit-log DB ({@link getAuditDb}) stays vec-free. Must load AFTER `PRAGMA
   * key` and BEFORE any `vec0` vtable — enforced by the ordering below.
   */
  loadVectorExtension?: boolean
}

/**
 * Open a SQLCipher-encrypted SQLite connection.
 *
 * Enforces the DR-004 MANDATORY ordering exactly (see
 * encryption-key-management.md): **open connection → `PRAGMA key` → loadExtension
 * → create vtables**. Loading an extension before the key is set fails on
 * SQLite 3.48+.
 *
 * The DEK is applied as a **RAW key** (`x'<64-hex>'`) so SQLCipher skips PBKDF2
 * passphrase derivation ("반복 키파생 방지") — the DEK is already a full-entropy
 * 256-bit key.
 */
export function openEncryptedDatabase(options: OpenEncryptedDatabaseOptions): DatabaseType {
  // This is a security-critical entry point — don't trust the caller blindly.
  // A truncated/corrupted DEK would otherwise silently key SQLCipher with the
  // wrong number of bytes.
  if (options.rawKey.length !== DEK_BYTE_LENGTH) {
    throw new Error(
      `SQLCipher RAW key must be exactly ${DEK_BYTE_LENGTH} bytes (256-bit), ` +
        `got ${options.rawKey.length}`,
    )
  }

  // 1. Open the connection.
  const db = new Database(options.path)

  // 2. Set the key BEFORE any other statement. RAW key form skips key derivation.
  const hexKey = options.rawKey.toString('hex')
  db.pragma(`key = "x'${hexKey}'"`)

  // 3. loadExtension (sqlite-vec) hook — opt-in. MUST run after PRAGMA key (this
  //    point) and before any virtual table is created. Reversing this order
  //    fails on SQLite 3.48+ (verified in the TASK-006 spike). The audit DB does
  //    not pass the flag, so it stays vec-free. Do not reorder.
  if (options.loadVectorExtension) {
    loadVecExtension(db)
  }

  // 4. WAL for concurrent read/write and crash resilience.
  db.pragma('journal_mode = WAL')

  return db
}

export interface AuditDbOptions {
  /** Directory (Electron `userData`) that holds the audit database file. */
  userDataDir: string
  rawKey: Buffer
}

const AUDIT_DB_FILENAME = 'audit.db'

let auditDb: DatabaseType | undefined

/**
 * Return the process-wide singleton audit-log database connection, opening it on
 * first use. Reused across the app so WAL state and prepared statements are
 * shared. Call {@link closeAll} to dispose (e.g. in tests or on app quit).
 */
export function getAuditDb(options: AuditDbOptions): DatabaseType {
  if (!auditDb) {
    auditDb = openEncryptedDatabase({
      path: join(options.userDataDir, AUDIT_DB_FILENAME),
      rawKey: options.rawKey,
    })
  }
  return auditDb
}

/** Close and forget the singleton connection(s). Safe to call when none is open. */
export function closeAll(): void {
  if (auditDb) {
    auditDb.close()
    auditDb = undefined
  }
}
