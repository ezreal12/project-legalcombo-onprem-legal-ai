import type { Database as DatabaseType } from 'better-sqlite3'
import type { Migration } from '../migrate'

/**
 * Index `audit_log(matter_id, timestamp)` (TASK-019 perf).
 *
 * `searchAuditLog` filters/sorts on `matter_id` and `timestamp` (see
 * `searchAuditLog.ts`), but `audit_log` only had its implicit `entry_id`
 * primary-key index. Every matter- and/or date-scoped search therefore
 * forced a full table scan, and `audit_log` is append-only and retains
 * history for deleted matters (architecture §4.5) — so it only grows over
 * an install's lifetime, never shrinks. `entry_id DESC` ordering is already
 * satisfied by the primary key, so no separate index is needed for that
 * part.
 */
const migration: Migration = {
  version: 3,
  name: 'audit-log-index',
  up(db: DatabaseType): void {
    db.exec(`
      CREATE INDEX idx_audit_log_matter_timestamp ON audit_log(matter_id, timestamp);
    `)
  },
}

export default migration
