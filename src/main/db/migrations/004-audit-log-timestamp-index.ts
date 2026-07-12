import type { Database as DatabaseType } from 'better-sqlite3'
import type { Migration } from '../migrate'

/**
 * Indexes for matter-less `audit_log` searches (TASK-019 perf, iteration 2).
 *
 * `idx_audit_log_matter_timestamp` (migration 003) only helps SQLite's query
 * planner when `matter_id` is constrained by an equality predicate — but the
 * matter filter in the search UI is optional (`AuditLogSearch.tsx` only adds
 * `matterId` when non-empty), so a date-range-only search or a
 * coverage-gap-only search (PRD-GAP-REQ-002 — reviewing coverage gaps across
 * all matters is a first-class workflow, not an edge case) builds a WHERE
 * clause with no `matter_id` predicate at all and still falls back to a full
 * scan of the ever-growing, append-only `audit_log` table.
 *
 * - `idx_audit_log_timestamp` covers the date-only (and unfiltered,
 *   newest-first) search shape.
 * - `idx_audit_log_coverage_gap` is a partial index scoped to
 *   `coverage_gap = 'true'` rows (the only value `searchAuditLog.ts`'s
 *   `coverageGapOnly` filter ever queries for), so it stays small and
 *   directly covers the coverage-gap-only search shape.
 *
 * Matter-scoped shapes (matter+date, matter+coverage_gap+date) are already
 * covered by migration 003's `idx_audit_log_matter_timestamp`, since an
 * equality match on the leading `matter_id` column lets SQLite seek into it
 * and then filter the remaining predicates.
 */
const migration: Migration = {
  version: 4,
  name: 'audit-log-timestamp-index',
  up(db: DatabaseType): void {
    db.exec(`
      CREATE INDEX idx_audit_log_timestamp ON audit_log(timestamp);
      CREATE INDEX idx_audit_log_coverage_gap ON audit_log(coverage_gap, timestamp) WHERE coverage_gap = 'true';
    `)
  },
}

export default migration
