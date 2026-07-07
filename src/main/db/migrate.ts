import type { Database as DatabaseType } from 'better-sqlite3'
import auditLogMigration from './migrations/001-audit-log'

/** A single forward schema migration. */
export interface Migration {
  /** Monotonic version number; migrations apply in ascending order. */
  version: number
  /** Short human-readable identifier. */
  name: string
  /** Apply the schema change. Runs inside a transaction. */
  up(db: DatabaseType): void
}

/** All migrations in apply order. Append new ones with the next version number. */
const MIGRATIONS: Migration[] = [auditLogMigration]

/**
 * Idempotently bring the database schema up to date.
 *
 * Tracks applied versions in `schema_migrations`; each pending migration runs
 * inside a transaction so a failure leaves the schema unchanged. Safe to call on
 * every startup — already-applied migrations are skipped.
 */
export function runMigrations(db: DatabaseType): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    INTEGER PRIMARY KEY,
      applied_at TEXT    NOT NULL
    );
  `)

  const isApplied = db.prepare('SELECT 1 FROM schema_migrations WHERE version = ?')
  const record = db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')

  for (const migration of [...MIGRATIONS].sort((a, b) => a.version - b.version)) {
    if (isApplied.get(migration.version)) continue
    db.transaction(() => {
      migration.up(db)
      record.run(migration.version, new Date().toISOString())
    })()
  }
}
