/**
 * Pure state machine for the "문제 신고하기" (Report a problem) button (TASK-005).
 * Extracted out of the React component so the idle -> working -> success/error
 * transitions and the re-entry guard (a second click while already working is a no-op)
 * are unit-testable without a DOM / component-testing library. The component wires this
 * up via useReducer and maps the resulting status through {@link reportStatusMessage}
 * for the aria-live announcement.
 */

import type { ReportStatus } from './reportText'

export interface ReportProblemState {
  readonly status: ReportStatus
  readonly error?: string
}

export type ReportProblemAction =
  | { readonly type: 'click' }
  | { readonly type: 'succeeded' }
  | { readonly type: 'failed'; readonly error?: string }

export const INITIAL_REPORT_PROBLEM_STATE: ReportProblemState = { status: 'idle', error: undefined }

export function reportProblemReducer(
  state: ReportProblemState,
  action: ReportProblemAction,
): ReportProblemState {
  switch (action.type) {
    case 'click':
      // Re-entry guard: while a report is already being built, a second click/Enter
      // must not restart the flow or drop the in-flight announcement.
      if (state.status === 'working') return state
      return { status: 'working', error: undefined }
    case 'succeeded':
      return { status: 'success', error: undefined }
    case 'failed':
      return { status: 'error', error: action.error }
    default:
      return state
  }
}
