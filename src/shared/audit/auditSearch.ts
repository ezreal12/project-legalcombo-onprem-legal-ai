// Shared contract for audit-log search (M4 / TASK-019, DR-005). PURE TYPES +
// PURE HELPERS ONLY — no runtime I/O, safe under isolatedModules in both
// tsconfig projects, and reusable unmodified by the main-process query
// (searchAuditLog.ts), the IPC boundary, and the renderer search UI.

import type { AuditRetrievedSource } from './auditLog'

/**
 * Hard cap on how many rows a single search/export request returns
 * (TASK-019 perf). `audit_log` is append-only and never shrinks, so an
 * unbounded `SELECT` on a long-lived install risks materializing the entire
 * table in the DB result, over IPC, in React state, and (for a PDF export)
 * in synchronous main-process rendering. A single-user local desktop app's
 * audit log rarely needs more than a few thousand rows in one search/export
 * pass; when a request would exceed this cap, `searchAuditLog` truncates to
 * the most recent `MAX_AUDIT_SEARCH_RESULTS` rows and reports
 * `truncated: true` so callers can surface — never silently drop — the fact
 * that older matches were excluded (narrow the matter/date filter to see
 * them).
 */
export const MAX_AUDIT_SEARCH_RESULTS = 5000

/**
 * Filter for `searchAuditLog`. `matterId` distinguishes "no filter" (absent
 * / `undefined`) from "unscoped queries only" (`null`, matching rows whose
 * `matter_id` column IS NULL) from "this specific matter" (a string id) —
 * including matter ids that no longer exist in `MatterService.listMatters()`,
 * since deleted matters' historical audit entries are retained
 * (architecture §4.5: append-only wins over matter deletion).
 */
export interface AuditSearchFilter {
  readonly matterId?: string | null
  /** Inclusive lower bound, full ISO instant. */
  readonly dateFrom?: string
  /** Inclusive upper bound, full ISO instant — see {@link toInclusiveDateToIso}. */
  readonly dateTo?: string
  /** When true, only rows with `coverage_gap = true` (PRD-GAP-REQ-002). */
  readonly coverageGapOnly?: boolean
}

/** Renderer-facing, camelCase shape of one `audit_log` row. */
export interface AuditLogEntry {
  readonly entryId: number
  readonly userId: string
  readonly matterId: string | null
  readonly timestamp: string
  readonly queryText: string
  readonly retrievedSources: AuditRetrievedSource[]
  readonly responseText: string
  readonly coverageGap: boolean
  readonly prevHash: string
  readonly entryHash: string
}

/**
 * `<input type="date">` values are date-only (`YYYY-MM-DD`), but `timestamp`
 * is a full ISO instant. Normalizing a "to" date to end-of-day (in UTC, the
 * same convention `now().toISOString()` writers already use) makes the
 * filter inclusive of the whole selected day rather than silently excluding
 * every entry after midnight.
 */
export function toInclusiveDateToIso(dateOnly: string): string {
  return `${dateOnly}T23:59:59.999Z`
}

/** Full ISO-8601 instant, e.g. `2026-07-01T00:00:00.000Z` (milliseconds optional). */
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

/**
 * Runtime shape/type validation for an untrusted `AuditSearchFilter` payload
 * crossing the IPC boundary (TASK-019 security). A `contextBridge`-exposed
 * channel is a trust boundary — a compromised or malicious renderer can call
 * `ipcRenderer.invoke` with any payload, bypassing TypeScript's compile-time
 * types entirely — so the main-process handler must re-validate rather than
 * blindly casting. Throws a descriptive `Error` (callers already trap/report
 * it) instead of letting a malformed field reach `searchAuditLog`'s
 * parameterized query, where better-sqlite3 would throw an
 * unhandled-exception-shaped error for a non-bindable param type.
 *
 * Rebuilds the filter field-by-field (rather than casting the payload
 * as-is) so stray/extra properties on the payload never leak through either.
 */
export function assertAuditSearchFilter(payload: unknown): AuditSearchFilter {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('audit search requires a filter object')
  }
  const { matterId, dateFrom, dateTo, coverageGapOnly } = payload as Record<string, unknown>

  if (matterId !== undefined && matterId !== null && typeof matterId !== 'string') {
    throw new Error('audit search filter matterId must be a string, null, or omitted')
  }
  if (dateFrom !== undefined && (typeof dateFrom !== 'string' || !ISO_INSTANT.test(dateFrom))) {
    throw new Error('audit search filter dateFrom must be an ISO-8601 instant string')
  }
  if (dateTo !== undefined && (typeof dateTo !== 'string' || !ISO_INSTANT.test(dateTo))) {
    throw new Error('audit search filter dateTo must be an ISO-8601 instant string')
  }
  if (coverageGapOnly !== undefined && typeof coverageGapOnly !== 'boolean') {
    throw new Error('audit search filter coverageGapOnly must be a boolean')
  }

  return {
    matterId: matterId as string | null | undefined,
    dateFrom: dateFrom as string | undefined,
    dateTo: dateTo as string | undefined,
    coverageGapOnly: coverageGapOnly as boolean | undefined,
  }
}
