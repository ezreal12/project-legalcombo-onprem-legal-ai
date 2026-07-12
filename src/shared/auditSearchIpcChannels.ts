import type { AuditSearchFilter, AuditLogEntry } from './audit/auditSearch'

/**
 * IPC channel name for audit-log search — the shared contract between the
 * main-process handler (src/main/ipc/auditSearchIpc.ts) and the preload
 * bridge (src/preload/index.ts). Mirrors matterIpcChannels.ts.
 */
export const AUDIT_SEARCH_CHANNEL = 'auditLog:search'

export type AuditSearchRequest = AuditSearchFilter

export interface AuditSearchResult {
  readonly entries: AuditLogEntry[]
  /** See `searchAuditLog`'s `AuditSearchLogResult.truncated` doc. */
  readonly truncated: boolean
}
