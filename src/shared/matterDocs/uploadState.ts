/**
 * Pure state machine for the matter-document upload control (TASK-021).
 *
 * Extracted from the React component so the idle → uploading → success/error
 * transitions and the re-entry guard (a second selection while an upload is in
 * flight is a no-op) are unit-testable without a DOM. The component wires this up
 * via useReducer and maps the status through {@link uploadStatusMessage} for the
 * aria-live announcement (AC#4: progress/success/failure announced to AT). All
 * strings are Korean, per the product locale.
 */

export type UploadStatus = 'idle' | 'uploading' | 'success' | 'error'

export interface UploadState {
  readonly status: UploadStatus
  readonly fileName?: string
  readonly error?: string
}

export type UploadAction =
  | { readonly type: 'start'; readonly fileName: string }
  | { readonly type: 'succeeded'; readonly fileName: string }
  | { readonly type: 'failed'; readonly error?: string }

export const INITIAL_UPLOAD_STATE: UploadState = { status: 'idle' }

export function uploadReducer(state: UploadState, action: UploadAction): UploadState {
  switch (action.type) {
    case 'start':
      // Re-entry guard: while an upload is in flight, a second selection must not
      // restart the flow or drop the in-flight announcement.
      if (state.status === 'uploading') return state
      return { status: 'uploading', fileName: action.fileName }
    case 'succeeded':
      return { status: 'success', fileName: action.fileName }
    case 'failed':
      return { status: 'error', error: action.error, fileName: state.fileName }
    default:
      return state
  }
}

/** Message announced to assistive tech for the current status (empty while idle). */
export function uploadStatusMessage(state: UploadState): string {
  switch (state.status) {
    case 'idle':
      return ''
    case 'uploading':
      return `${state.fileName ?? '문서'} 업로드 중입니다…`
    case 'success':
      return `${state.fileName ?? '문서'} 업로드가 완료되어 이 매터에서 검색할 수 있습니다.`
    case 'error':
      return state.error
        ? `업로드에 실패했습니다: ${state.error}`
        : '업로드에 실패했습니다.'
  }
}
