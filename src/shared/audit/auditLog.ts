// Shared audit-log contract (M4 / TASK-017, DR-005). PURE TYPES ONLY — no
// runtime code, safe under isolatedModules in both tsconfig projects.
//
// Every processed research query appends one immutable, hash-chained entry to
// the `audit_log` store (src/main/db/migrations/001-audit-log.ts). This module
// defines the shape callers (the research orchestrator) provide and the
// injectable seam (`AuditLogWriter`) that performs the write, so the
// orchestrator stays unit-testable without a real SQLCipher database.

/** A retrieved source recorded alongside the query/answer for audit purposes. */
export interface AuditRetrievedSource {
  documentId: string
  documentTitle: string
  anchorLabel: string
}

/**
 * The fields captured for a single audit-log entry. `matterId` is `null` when
 * the query was not matter-scoped (TASK-017 ships before matter-scoped
 * queries exist — see M5/TASK-022 — so it is always `null` today; the field
 * is typed to carry a real id later with no schema/module change).
 */
export interface AuditLogEntryInput {
  userId: string
  matterId: string | null
  queryText: string
  retrievedSources: AuditRetrievedSource[]
  responseText: string
  coverageGap: boolean
}

/** Injectable seam that appends one entry to the append-only, hash-chained store. */
export interface AuditLogWriter {
  record(entry: AuditLogEntryInput): void
}

/** Default `userId` for this single-user, on-prem desktop app. */
export const DEFAULT_AUDIT_USER_ID = 'local-user'
