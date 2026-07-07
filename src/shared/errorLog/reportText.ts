/**
 * Pure UI copy + status→announcement mapping for the "문제 신고하기" flow (TASK-005).
 * Kept separate from the component so the announcement logic (surfaced via aria-live)
 * is unit-testable without a DOM. All strings are Korean, per the product locale.
 */

export type ReportStatus = 'idle' | 'working' | 'success' | 'error'

export const REPORT_BUTTON_LABEL = '문제 신고하기'

const MESSAGES: Record<Exclude<ReportStatus, 'idle'>, string> = {
  working: '로그 모음 파일을 생성하는 중입니다…',
  success: '로그 모음 파일이 생성되어 파일 탐색기에서 열렸습니다.',
  error: '로그 모음 파일 생성에 실패했습니다.',
}

/** Message announced to assistive tech for the current status (empty while idle). */
export function reportStatusMessage(status: ReportStatus, error?: string): string {
  if (status === 'idle') return ''
  if (status === 'error' && error) return `로그 모음 파일 생성에 실패했습니다: ${error}`
  return MESSAGES[status]
}
