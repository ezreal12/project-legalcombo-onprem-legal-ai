import type { Database as DatabaseType } from 'better-sqlite3'
import type { AuditRetrievedSource } from '../../shared/audit/auditLog'
import type { AuditLogEntry, AuditSearchFilter } from '../../shared/audit/auditSearch'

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
 */
export function searchAuditLog(db: DatabaseType, filter: AuditSearchFilter): AuditLogEntry[] {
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

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
  const rows = db
    .prepare(`SELECT * FROM audit_log ${where} ORDER BY entry_id DESC`)
    .all(params) as AuditLogRow[]

  return rows.map(toEntry)
}
