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

// CWE-1236 (CSV formula injection): a field whose first character is one of
// these is interpreted by Excel/LibreOffice/Google Sheets as the start of a
// formula the moment a user opens the exported file. `queryText` is
// free-typed by the user and `responseText` is LLM-generated (which can
// echo content from ingested, possibly adversary-authored, matter
// documents) — both are attacker-influenceable. Per OWASP's CSV Injection
// guidance, prefixing a leading apostrophe forces spreadsheet software to
// treat the cell as plain text instead of evaluating it as a formula.
const FORMULA_TRIGGER = /^[=+\-@\t\r]/

function neutralizeFormulaPrefix(value: string): string {
  // Several spreadsheet CSV-import paths trim/normalize leading whitespace
  // before formula detection, so a field like " =1+1" is just as dangerous
  // as "=1+1" — decide whether to escape by looking past leading whitespace,
  // but prefix the apostrophe onto the *original* value so the field's
  // actual leading whitespace (real user/LLM content) is preserved verbatim.
  // The stripped whitespace must exclude `\t`/`\r` themselves: they're
  // trigger characters in their own right (see FORMULA_TRIGGER above), so
  // consuming them here before the trigger test would hide, rather than
  // detect, a field that literally starts with one of them.
  const trigger = value.replace(/^(?:(?!\t|\r)\s)+/, '')
  return FORMULA_TRIGGER.test(trigger) ? `'${value}` : value
}

/** RFC 4180 field escaping: quote-wrap and double any embedded quote when the field contains a comma, quote, or newline. */
function escapeCsvField(value: string): string {
  const neutralized = neutralizeFormulaPrefix(value)
  if (/[",\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`
  }
  return neutralized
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
