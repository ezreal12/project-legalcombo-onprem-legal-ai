import type { Database as DatabaseType } from 'better-sqlite3'
import type { Migration } from '../migrate'

/**
 * Initial audit-log store (DR-005 / architecture §4.5).
 *
 * This task creates the **store only** — the append-only, hash-chained schema
 * plus tamper-evidence triggers. The insert / hash-chain WRITE logic ships in
 * M4; here `prev_hash` / `entry_hash` are plain columns with no population.
 */
const migration: Migration = {
  version: 1,
  name: 'audit-log',
  up(db: DatabaseType): void {
    db.exec(`
      CREATE TABLE audit_log (
        entry_id          INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id           TEXT    NOT NULL,
        matter_id         TEXT,
        timestamp         TEXT    NOT NULL,
        query_text        TEXT    NOT NULL,
        retrieved_sources TEXT    NOT NULL,
        response_text     TEXT    NOT NULL,
        coverage_gap      TEXT,
        prev_hash         TEXT    NOT NULL,
        entry_hash        TEXT    NOT NULL
      );

      -- Append-only: the audit trail must be tamper-evident, so rows can never
      -- be modified or removed once written.
      CREATE TRIGGER audit_log_no_update
        BEFORE UPDATE ON audit_log
      BEGIN
        SELECT RAISE(ABORT, 'audit_log is append-only');
      END;

      CREATE TRIGGER audit_log_no_delete
        BEFORE DELETE ON audit_log
      BEGIN
        SELECT RAISE(ABORT, 'audit_log is append-only');
      END;
    `)
  },
}

export default migration
