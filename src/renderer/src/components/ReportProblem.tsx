import { useReducer, type JSX } from 'react'
import { REPORT_BUTTON_LABEL, reportStatusMessage } from '../../../shared/errorLog/reportText'
import {
  INITIAL_REPORT_PROBLEM_STATE,
  reportProblemReducer,
} from '../../../shared/errorLog/reportProblemState'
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
 *
 * The idle -> working -> success/error transitions (and the re-entry guard) live in the
 * pure {@link reportProblemReducer} so they are unit-testable without a DOM — see
 * tests/unit/errorLog/reportProblemState.test.ts.
 */
export function ReportProblem(): JSX.Element {
  const [state, dispatch] = useReducer(reportProblemReducer, INITIAL_REPORT_PROBLEM_STATE)

  async function handleClick(): Promise<void> {
    if (state.status === 'working') return
    dispatch({ type: 'click' })
    try {
      const outcome = await window.appShell.errorLog.createReport()
      if (outcome.ok) {
        dispatch({ type: 'succeeded' })
      } else {
        dispatch({ type: 'failed', error: outcome.error })
      }
    } catch (err) {
      dispatch({ type: 'failed', error: err instanceof Error ? err.message : String(err) })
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
        aria-busy={state.status === 'working'}
        data-testid="report-problem-button"
      >
        {REPORT_BUTTON_LABEL}
      </button>
      <span
        role="status"
        aria-live="polite"
        className={`${styles.status} ${state.status === 'error' ? styles.statusError : ''}`.trim()}
        data-testid="report-problem-status"
      >
        {reportStatusMessage(state.status, state.error)}
      </span>
    </div>
  )
}
