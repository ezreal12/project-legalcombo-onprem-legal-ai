// Shared contract for audit-log search (M4 / TASK-019, DR-005). PURE TYPES +
// PURE HELPERS ONLY — no runtime I/O, safe under isolatedModules in both
// tsconfig projects, and reusable unmodified by the main-process query
// (searchAuditLog.ts), the IPC boundary, and the renderer search UI.

import type { AuditRetrievedSource } from './auditLog'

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
