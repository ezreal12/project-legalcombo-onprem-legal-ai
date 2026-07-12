import type { AuditSearchFilter } from './audit/auditSearch'

/**
 * IPC channel name for audit-log export — the shared contract between the
 * main-process handler (src/main/ipc/auditExportIpc.ts) and the preload
 * bridge (src/preload/index.ts). Mirrors REPORT_CREATE_CHANNEL's
 * build-then-reveal shape (src/shared/errorLog/channels.ts).
 */
export const AUDIT_EXPORT_CHANNEL = 'auditLog:export'

/** Human-facing ledger format the export bundle embeds alongside the machine-verifiable files. */
export type AuditExportFormat = 'pdf' | 'csv'

export interface AuditExportRequest {
  readonly filter: AuditSearchFilter
  readonly format: AuditExportFormat
}

export interface AuditExportResult {
  readonly ok: boolean
  readonly entryCount?: number
  /** See `searchAuditLog`'s `AuditSearchLogResult.truncated` doc. Present only when `ok`. */
  readonly truncated?: boolean
  readonly error?: string
}
