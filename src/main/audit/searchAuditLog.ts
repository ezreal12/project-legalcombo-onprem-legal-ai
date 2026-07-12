import type { Database as DatabaseType } from 'better-sqlite3'
import type { AuditRetrievedSource } from '../../shared/audit/auditLog'
import {
  MAX_AUDIT_SEARCH_RESULTS,
  type AuditLogEntry,
  type AuditSearchFilter,
} from '../../shared/audit/auditSearch'

interface AuditLogRow {
  entry_id: number
  user_id: string
  matter_id: string | null
  timestamp: string
  query_text: string
  retrieved_sources: string
  response_text: string
  coverage_gap: string | null
  prev_hash: string
  entry_hash: string
}

function toEntry(row: AuditLogRow): AuditLogEntry {
  return {
    entryId: row.entry_id,
    userId: row.user_id,
    matterId: row.matter_id,
    timestamp: row.timestamp,
    queryText: row.query_text,
    retrievedSources: JSON.parse(row.retrieved_sources) as AuditRetrievedSource[],
    responseText: row.response_text,
    coverageGap: row.coverage_gap === 'true',
    prevHash: row.prev_hash,
    entryHash: row.entry_hash,
  }
}

/** Result of a bounded `searchAuditLog` query — see `truncated`'s doc below. */
export interface AuditSearchLogResult {
  readonly entries: AuditLogEntry[]
  /**
   * `true` when more rows matched the filter than fit under the cap (the
   * default `MAX_AUDIT_SEARCH_RESULTS`, or the caller-supplied `limit`) —
   * `entries` holds only the most recent rows up to that cap. Callers must
   * surface this rather than silently dropping the excluded rows (narrow
   * the matter/date filter to see them).
   */
  readonly truncated: boolean
}

export interface SearchAuditLogOptions {
  /** Row cap for this call; defaults to `MAX_AUDIT_SEARCH_RESULTS`. */
  readonly limit?: number
}

/**
 * Search the `audit_log` store (TASK-019 / DR-005 / PRD-AUD-REQ-003,004,
 * PRD-GAP-REQ-002). Parameterized `WHERE` (no string-concatenated filter
 * values), newest-first, so exporting reuses the same ordering the UI shows.
 *
 * `matterId` is three-valued: absent/`undefined` means "no matter filter",
 * `null` means "unscoped entries only" (`matter_id IS NULL`), and a string
 * means "this matter id" — including matter ids that no longer exist in
 * `MatterService`, since deleted matters' audit history is retained
 * (architecture §4.5).
 *
 * Bounded by `limit` (default `MAX_AUDIT_SEARCH_RESULTS`) so a wide filter
 * on a long-lived, append-only, ever-growing log can't materialize an
 * unbounded result set in the DB, over IPC, in React state, or (for a PDF
 * export) during synchronous main-process rendering — see
 * `MAX_AUDIT_SEARCH_RESULTS`'s doc comment.
 */
export function searchAuditLog(
  db: DatabaseType,
  filter: AuditSearchFilter,
  options: SearchAuditLogOptions = {},
): AuditSearchLogResult {
  const limit = options.limit ?? MAX_AUDIT_SEARCH_RESULTS
  const clauses: string[] = []
  const params: Record<string, unknown> = {}

  if (filter.matterId === null) {
    clauses.push('matter_id IS NULL')
  } else if (filter.matterId !== undefined) {
    clauses.push('matter_id = @matterId')
    params['matterId'] = filter.matterId
  }

  if (filter.dateFrom !== undefined) {
    clauses.push('timestamp >= @dateFrom')
    params['dateFrom'] = filter.dateFrom
  }

  if (filter.dateTo !== undefined) {
    clauses.push('timestamp <= @dateTo')
    params['dateTo'] = filter.dateTo
  }

  if (filter.coverageGapOnly) {
    clauses.push("coverage_gap = 'true'")
  }

  // Fetch one row past the cap so we can tell "exactly at the cap" apart
  // from "more rows exist" without a separate COUNT(*) query.
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
  const rows = db
    .prepare(`SELECT * FROM audit_log ${where} ORDER BY entry_id DESC LIMIT @fetchLimit`)
    .all({ ...params, fetchLimit: limit + 1 }) as AuditLogRow[]

  const truncated = rows.length > limit
  return { entries: rows.slice(0, limit).map(toEntry), truncated }
}
