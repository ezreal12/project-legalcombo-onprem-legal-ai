import type { JSX } from 'react'
import type { ResearchStatus } from '../../../shared/rag/research'
import { researchAnnouncement, ABORT_BUTTON_LABEL } from '../research/text'
import styles from './ResearchProgress.module.css'

export interface ResearchProgressProps {
  readonly status: ResearchStatus
  readonly prefillComplete: boolean
  readonly streamingText: string
  readonly onAbort: () => void
}

const IN_FLIGHT: ReadonlySet<ResearchStatus> = new Set<ResearchStatus>(['searching', 'generating'])

/**
 * The live status surface for the research run. A single `role="status"`
 * aria-live="polite" region announces every state change (searching, prefill,
 * generating, answer arrival, coverage gap, error) to screen readers
 * automatically. While a run is in flight it also shows a visible progress
 * indicator, the partial streamed answer, and a keyboard-operable abort control.
 */
export function ResearchProgress({
  status,
  prefillComplete,
  streamingText,
  onAbort,
}: ResearchProgressProps): JSX.Element {
  const inFlight = IN_FLIGHT.has(status)

  return (
    <div className={styles.container}>
      {/* Always mounted so aria-live announces changes as the text content updates. */}
      <p role="status" aria-live="polite" className={styles.announce} data-testid="research-status">
        {researchAnnouncement(status, prefillComplete)}
      </p>

      {inFlight && (
        <div className={styles.progress} data-testid="research-progress">
          <span className={styles.spinner} aria-hidden="true" />
          <span className={styles.phase}>
            {status === 'searching'
              ? '검색 중…'
              : prefillComplete
                ? '답변 생성 중…'
                : '답변 준비 중…'}
          </span>
          <button
            type="button"
            className={styles.abort}
            onClick={onAbort}
            data-testid="research-abort"
          >
            {ABORT_BUTTON_LABEL}
          </button>
        </div>
      )}

      {inFlight && prefillComplete && streamingText.length > 0 && (
        <p className={styles.streaming} data-testid="research-streaming">
          {streamingText}
        </p>
      )}
    </div>
  )
}
