/**
 * Pure state machines for the audit-log search + export UI (TASK-019 /
 * DR-005). Extracted out of the React component, mirroring
 * `reportProblemState.ts`/`uploadState.ts`, so the idle → in-flight →
 * success/error transitions and the re-entry guards are unit-testable
 * without a DOM. The component wires these up via two `useReducer`s and maps
 * the resulting status through the `*StatusMessage` helpers for the
 * `aria-live` announcements (AC: 검색결과/빈결과 상태를 aria-live로 안내).
 */

import type { AuditLogEntry } from './auditSearch'

// --- Search ---

export type AuditSearchStatus = 'idle' | 'searching' | 'success' | 'error'

export interface AuditSearchState {
  readonly status: AuditSearchStatus
  readonly entries: readonly AuditLogEntry[]
  readonly error?: string
}

export type AuditSearchAction =
  | { readonly type: 'search' }
  | { readonly type: 'searchSucceeded'; readonly entries: readonly AuditLogEntry[] }
  | { readonly type: 'searchFailed'; readonly error?: string }

export const INITIAL_AUDIT_SEARCH_STATE: AuditSearchState = { status: 'idle', entries: [] }

export function auditSearchReducer(state: AuditSearchState, action: AuditSearchAction): AuditSearchState {
  switch (action.type) {
    case 'search':
      // Re-entry guard: a second submit while already searching must not
      // restart the flow or drop the in-flight announcement.
      if (state.status === 'searching') return state
      return { status: 'searching', entries: state.entries }
    case 'searchSucceeded':
      return { status: 'success', entries: action.entries }
    case 'searchFailed':
      return { status: 'error', entries: state.entries, error: action.error }
    default:
      return state
  }
}

/** Message announced to assistive tech for the current search status (empty while idle). */
export function auditSearchStatusMessage(state: AuditSearchState): string {
  switch (state.status) {
    case 'idle':
      return ''
    case 'searching':
      return '감사로그를 검색 중입니다…'
    case 'success':
      return state.entries.length === 0
        ? '검색 결과가 없습니다.'
        : `검색 결과 ${state.entries.length}건을 찾았습니다.`
    case 'error':
      return state.error ? `검색에 실패했습니다: ${state.error}` : '검색에 실패했습니다.'
  }
}

// --- Export ---

export type AuditExportStatus = 'idle' | 'exporting' | 'success' | 'error'

export interface AuditExportState {
  readonly status: AuditExportStatus
  readonly error?: string
}

export type AuditExportAction =
  | { readonly type: 'export' }
  | { readonly type: 'exportSucceeded' }
  | { readonly type: 'exportFailed'; readonly error?: string }

export const INITIAL_AUDIT_EXPORT_STATE: AuditExportState = { status: 'idle' }

export function auditExportReducer(state: AuditExportState, action: AuditExportAction): AuditExportState {
  switch (action.type) {
    case 'export':
      // Re-entry guard: a second click while already exporting is a no-op.
      if (state.status === 'exporting') return state
      return { status: 'exporting' }
    case 'exportSucceeded':
      return { status: 'success' }
    case 'exportFailed':
      return { status: 'error', error: action.error }
    default:
      return state
  }
}

/** Message announced to assistive tech for the current export status (empty while idle). */
export function auditExportStatusMessage(state: AuditExportState): string {
  switch (state.status) {
    case 'idle':
      return ''
    case 'exporting':
      return '내보내는 중입니다…'
    case 'success':
      return '내보내기가 완료되어 파일 위치를 열었습니다.'
    case 'error':
      return state.error ? `내보내기에 실패했습니다: ${state.error}` : '내보내기에 실패했습니다.'
  }
}
