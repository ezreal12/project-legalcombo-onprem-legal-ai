import { useState, type JSX } from 'react'
import {
  REPORT_BUTTON_LABEL,
  reportStatusMessage,
  type ReportStatus,
} from '../../../shared/errorLog/reportText'
import styles from './ReportProblem.module.css'

/**
 * "문제 신고하기" (Report a problem) control (TASK-005). Always-visible shell chrome:
 * on activation it asks main to bundle the local error logs into a zip and reveal it in
 * the OS file manager — no data ever leaves the machine.
 *
 * Accessibility (acceptance criterion): a native <button>, so it is keyboard operable
 * (Tab to focus, Enter/Space to activate) with a visible focus ring. Progress / success
 * / failure are announced via an `aria-live="polite"` status region. The button is not
 * disabled while working (that would steal focus and drop the announcement); re-entry is
 * guarded in code and signalled with `aria-busy`.
 */
export function ReportProblem(): JSX.Element {
  const [status, setStatus] = useState<ReportStatus>('idle')
  const [error, setError] = useState<string | undefined>(undefined)

  async function handleClick(): Promise<void> {
    if (status === 'working') return
    setStatus('working')
    setError(undefined)
    try {
      const outcome = await window.appShell.errorLog.createReport()
      if (outcome.ok) {
        setStatus('success')
      } else {
        setError(outcome.error)
        setStatus('error')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setStatus('error')
    }
  }

  return (
    <div className={styles.container}>
      <p className={styles.hint}>
        문제가 발생했나요? 최근 오류 로그를 하나의 파일로 모아 지원팀에 첨부해 보낼 수 있습니다.
      </p>
      <button
        type="button"
        className={styles.button}
        onClick={() => void handleClick()}
        aria-busy={status === 'working'}
        data-testid="report-problem-button"
      >
        {REPORT_BUTTON_LABEL}
      </button>
      <span
        role="status"
        aria-live="polite"
        className={`${styles.status} ${status === 'error' ? styles.statusError : ''}`.trim()}
        data-testid="report-problem-status"
      >
        {reportStatusMessage(status, error)}
      </span>
    </div>
  )
}
