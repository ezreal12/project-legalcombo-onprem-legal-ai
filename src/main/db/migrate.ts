import type { Database as DatabaseType } from 'better-sqlite3'
import auditLogMigration from './migrations/001-audit-log'
import auditCheckpointsMigration from './migrations/002-audit-checkpoints'
import auditLogIndexMigration from './migrations/003-audit-log-index'
import auditLogTimestampIndexMigration from './migrations/004-audit-log-timestamp-index'

/** A single forward schema migration. */
export interface Migration {
  /** Monotonic version number; migrations apply in ascending order. */
  version: number
  /** Short human-readable identifier. */
  name: string
  /** Apply the schema change. Runs inside a transaction. */
  up(db: DatabaseType): void
}

/**
 * Default migration set — the app-global audit-log store. Callers that manage a
 * different database (e.g. a per-matter sqlite-vec file) pass their own set so
 * an audit schema is never applied to the wrong DB.
 */
export const AUDIT_MIGRATIONS: Migration[] = [
  auditLogMigration,
  auditCheckpointsMigration,
  auditLogIndexMigration,
  auditLogTimestampIndexMigration,
]

/**
 * Idempotently bring the database schema up to date.
 *
 * Tracks applied versions in `schema_migrations`; each pending migration runs
 * inside a transaction so a failure leaves the schema unchanged. Safe to call on
 * every startup — already-applied migrations are skipped. Each database has its
 * own `schema_migrations` table, so version numbers are scoped per migration set
 * (the audit set and the matter-vec set both start at version 1).
 */
export function runMigrations(db: DatabaseType, migrations: Migration[] = AUDIT_MIGRATIONS): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    INTEGER PRIMARY KEY,
      applied_at TEXT    NOT NULL
    );
  `)

  const isApplied = db.prepare('SELECT 1 FROM schema_migrations WHERE version = ?')
  const record = db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')

  for (const migration of [...migrations].sort((a, b) => a.version - b.version)) {
    if (isApplied.get(migration.version)) continue
    db.transaction(() => {
      migration.up(db)
      record.run(migration.version, new Date().toISOString())
    })()
  }
}
