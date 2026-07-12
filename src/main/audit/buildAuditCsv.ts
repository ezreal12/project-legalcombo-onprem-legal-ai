import type { AuditLogEntry } from '../../shared/audit/auditSearch'

const HEADER = [
  'entryId',
  'userId',
  'matterId',
  'timestamp',
  'queryText',
  'responseText',
  'coverageGap',
  'prevHash',
  'entryHash',
]

/** RFC 4180 field escaping: quote-wrap and double any embedded quote when the field contains a comma, quote, or newline. */
function escapeCsvField(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function toRow(entry: AuditLogEntry): string {
  return [
    String(entry.entryId),
    entry.userId,
    entry.matterId ?? '',
    entry.timestamp,
    entry.queryText,
    entry.responseText,
    String(entry.coverageGap),
    entry.prevHash,
    entry.entryHash,
  ]
    .map(escapeCsvField)
    .join(',')
}

/**
 * Renders the human-facing CSV ledger for the audit-export bundle (TASK-019).
 * `retrievedSources` is deliberately omitted from the CSV columns (nested
 * JSON would need awkward escaping in a flat table) — the lossless,
 * machine-verifiable `audit-log-entries.json` in the same bundle carries it.
 */
export function buildAuditCsv(entries: readonly AuditLogEntry[]): string {
  const lines = [HEADER.join(','), ...entries.map(toRow)]
  return lines.join('\n') + '\n'
}
