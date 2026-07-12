import { AUDIT_SEARCH_CHANNEL, type AuditSearchResult } from '../../shared/auditSearchIpcChannels'
import { assertAuditSearchFilter, type AuditSearchFilter } from '../../shared/audit/auditSearch'

/**
 * The single method this module needs from Electron's `ipcMain`. Injected as an
 * interface (rather than importing `ipcMain` directly) so the handler is
 * unit-testable under Node without an Electron runtime — mirrors `matterIpc.ts`.
 */
export interface IpcHandleRegistrar {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

export interface AuditSearchIpcDeps {
  readonly search: (filter: AuditSearchFilter) => AuditSearchResult
}

/**
 * Register the audit-log search IPC handler (TASK-019 / PRD-AUD-REQ-003,004,
 * PRD-GAP-REQ-002). An IPC boundary must never trust its inputs, so the
 * renderer-supplied filter is validated (real field-level shape/type
 * checks — see `assertAuditSearchFilter`) before being passed to `search`.
 * Call once inside `startApp()`.
 */
export function registerAuditSearchIpc(ipc: IpcHandleRegistrar, deps: AuditSearchIpcDeps): void {
  ipc.handle(AUDIT_SEARCH_CHANNEL, async (_event, payload): Promise<AuditSearchResult> => {
    const filter = assertAuditSearchFilter(payload)
    return deps.search(filter)
  })
}
