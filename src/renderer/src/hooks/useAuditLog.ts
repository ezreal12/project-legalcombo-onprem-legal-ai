import { useCallback, useReducer } from 'react'
import {
  INITIAL_AUDIT_SEARCH_STATE,
  auditSearchReducer,
  INITIAL_AUDIT_EXPORT_STATE,
  auditExportReducer,
  type AuditSearchState,
  type AuditExportState,
} from '../../../shared/audit/auditSearchState'
import type { AuditSearchFilter } from '../../../shared/audit/auditSearch'
import type { AuditExportFormat } from '../../../shared/auditExportIpcChannels'

export interface AuditLogHook {
  readonly searchState: AuditSearchState
  readonly exportState: AuditExportState
  readonly search: (filter: AuditSearchFilter) => void
  readonly exportLog: (filter: AuditSearchFilter, format: AuditExportFormat) => void
}

/**
 * Bridges the renderer to the main-process audit-log search + export feature
 * (TASK-019 / DR-005). Both `window.appShell.auditLog.search`/`export` run
 * entirely in main; this hook only dispatches the pure
 * `auditSearchReducer`/`auditExportReducer` transitions around the async
 * call, mirroring `useResearch`'s ask/abort shape.
 */
export function useAuditLog(): AuditLogHook {
  const [searchState, searchDispatch] = useReducer(auditSearchReducer, INITIAL_AUDIT_SEARCH_STATE)
  const [exportState, exportDispatch] = useReducer(auditExportReducer, INITIAL_AUDIT_EXPORT_STATE)

  const search = useCallback((filter: AuditSearchFilter) => {
    searchDispatch({ type: 'search' })
    window.appShell.auditLog.search(filter).then(
      (result) =>
        searchDispatch({ type: 'searchSucceeded', entries: result.entries, truncated: result.truncated }),
      (err) =>
        searchDispatch({ type: 'searchFailed', error: err instanceof Error ? err.message : String(err) }),
    )
  }, [])

  const exportLog = useCallback((filter: AuditSearchFilter, format: AuditExportFormat) => {
    exportDispatch({ type: 'export' })
    window.appShell.auditLog.export(filter, format).then(
      (result) => {
        if (result.ok) exportDispatch({ type: 'exportSucceeded', truncated: result.truncated })
        else exportDispatch({ type: 'exportFailed', error: result.error })
      },
      (err) =>
        exportDispatch({ type: 'exportFailed', error: err instanceof Error ? err.message : String(err) }),
    )
  }, [])

  return { searchState, exportState, search, exportLog }
}
