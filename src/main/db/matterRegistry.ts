import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import type { Database as DatabaseType } from 'better-sqlite3'
import type { MatterRecord } from '../../shared/matter/matter'
import { openEncryptedDatabase } from './sqlcipher'
import { runMigrations, type Migration } from './migrate'

const REGISTRY_DB_FILENAME = 'matters.db'

/**
 * Central matter index. Stored as an encrypted SQLCipher DB (not plaintext JSON)
 * because matter titles are privileged — typically client names.
 */
const REGISTRY_MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'matter-registry',
    up: (db) =>
      db.exec(`
        CREATE TABLE matters (
          matter_id  TEXT PRIMARY KEY,
          title      TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `),
  },
]

export interface MatterRegistryOptions {
  /** Directory (Electron `userData`) holding the registry file. */
  userDataDir: string
  /** 32-byte raw DEK. The registry is app-global, so it uses the DEK directly. */
  rawKey: Buffer
}

interface MatterRow {
  matter_id: string
  title: string
  created_at: string
}

const toRecord = (row: MatterRow): MatterRecord => ({
  matterId: row.matter_id,
  title: row.title,
  createdAt: row.created_at,
})

/**
 * Encrypted registry of matters. One app-global file (`matters.db`) keyed with
 * the DEK, holding just the id / title / created_at index. The per-matter
 * document vectors live in separate, separately-keyed files (see
 * {@link MatterService}); this is only the catalogue.
 */
export class MatterRegistry {
  private readonly db: DatabaseType

  constructor(options: MatterRegistryOptions) {
    this.db = openEncryptedDatabase({
      path: join(options.userDataDir, REGISTRY_DB_FILENAME),
      rawKey: options.rawKey,
    })
    runMigrations(this.db, REGISTRY_MIGRATIONS)
  }

  /** Create and persist a new matter, returning the stored record. */
  create(title: string): MatterRecord {
    const record: MatterRecord = {
      matterId: randomUUID(),
      title,
      createdAt: new Date().toISOString(),
    }
    this.db
      .prepare('INSERT INTO matters (matter_id, title, created_at) VALUES (?, ?, ?)')
      .run(record.matterId, record.title, record.createdAt)
    return record
  }

  /** All matters, newest first. */
  list(): MatterRecord[] {
    const rows = this.db
      .prepare('SELECT matter_id, title, created_at FROM matters ORDER BY created_at DESC')
      .all() as MatterRow[]
    return rows.map(toRecord)
  }

  /** A single matter, or `undefined` if the id is unknown. */
  get(matterId: string): MatterRecord | undefined {
    const row = this.db
      .prepare('SELECT matter_id, title, created_at FROM matters WHERE matter_id = ?')
      .get(matterId) as MatterRow | undefined
    return row ? toRecord(row) : undefined
  }

  /** Remove a matter from the index. Idempotent. */
  delete(matterId: string): void {
    this.db.prepare('DELETE FROM matters WHERE matter_id = ?').run(matterId)
  }

  /** Close the underlying connection. */
  close(): void {
    this.db.close()
  }
}
