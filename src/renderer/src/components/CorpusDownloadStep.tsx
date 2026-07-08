import { useEffect, type JSX } from 'react'
import type { CorpusPhase, CorpusProgress } from '../../../shared/corpusIpcChannels'
import { useCorpusDownload } from '../hooks/useCorpusDownload'
import {
  CORPUS_STEP_TITLE,
  CORPUS_STEP_DESCRIPTION,
  CORPUS_START_LABEL,
  CORPUS_RETRY_LABEL,
  CORPUS_PHASE_DOWNLOAD_LABEL,
  CORPUS_PHASE_INDEX_LABEL,
  CORPUS_PHASE_RECONCILE_LABEL,
  CORPUS_COMPLETE_LABEL,
  CORPUS_ERROR_PREFIX,
} from '../install/text'
import { formatEta, formatLastUpdated, progressAnnouncement } from '../install/corpusStepView'
import styles from './CorpusDownloadStep.module.css'

/**
 * Install-step panel that downloads the caselaw/statute corpus and builds the search index,
 * showing live progress, a throughput ETA, and screen-reader announcements. Self-contained
 * (owns its `useCorpusDownload` hook + copy) so TASK-027 can relocate it into the DR-008
 * wizard sequence as a move, not a rewrite. Stable data-testids drive the e2e assertions.
 */
export interface CorpusDownloadStepProps {
  /** Fired once the corpus build reaches 'complete', so the wizard can enable advancing. */
  readonly onComplete?: () => void
}

export function CorpusDownloadStep({ onComplete }: CorpusDownloadStepProps = {}): JSX.Element {
  const { phase, lastUpdatedAt, progress, start, retry } = useCorpusDownload()

  useEffect(() => {
    if (phase === 'complete') onComplete?.()
  }, [phase, onComplete])

  return (
    <CorpusDownloadStepView
      phase={phase}
      lastUpdatedAt={lastUpdatedAt}
      progress={progress}
      onStart={start}
      onRetry={retry}
    />
  )
}

export interface CorpusDownloadStepViewProps {
  readonly phase: CorpusPhase
  readonly lastUpdatedAt: string | null
  readonly progress: CorpusProgress | null
  readonly onStart: () => void
  readonly onRetry: () => void
}

/** Pure render of the step for a given state — no IPC, so it is unit-testable in isolation. */
export function CorpusDownloadStepView({
  phase,
  lastUpdatedAt,
  progress,
  onStart,
  onRetry,
}: CorpusDownloadStepViewProps): JSX.Element {
  return (
    <section
      className={styles.step}
      aria-labelledby="corpus-step-title"
      data-testid="corpus-download-step"
    >
      <h2 id="corpus-step-title" className={styles.title}>
        {CORPUS_STEP_TITLE}
      </h2>
      <p className={styles.description}>{CORPUS_STEP_DESCRIPTION}</p>

      {phase === 'idle' && (
        <button type="button" className={styles.action} data-testid="corpus-start" onClick={onStart}>
          {CORPUS_START_LABEL}
        </button>
      )}

      {phase === 'running' && <RunningView progress={progress} />}

      {phase === 'complete' && (
        <div
          className={styles.complete}
          role="status"
          aria-live="polite"
          data-testid="corpus-complete"
        >
          <p className={styles.completeLabel}>{CORPUS_COMPLETE_LABEL}</p>
          <p className={styles.lastUpdated}>
            최종 갱신:{' '}
            <span data-testid="corpus-last-updated">{formatLastUpdated(lastUpdatedAt)}</span>
          </p>
        </div>
      )}

      {phase === 'error' && (
        <div className={styles.errorBox}>
          <p className={styles.error} role="alert" data-testid="corpus-error">
            {CORPUS_ERROR_PREFIX}
            {progress?.phase === 'error' ? `: ${progress.message}` : ''}
          </p>
          <button type="button" className={styles.action} data-testid="corpus-retry" onClick={onRetry}>
            {CORPUS_RETRY_LABEL}
          </button>
        </div>
      )}
    </section>
  )
}

function RunningView({ progress }: { progress: CorpusProgress | null }): JSX.Element {
  const determinate =
    progress !== null && (progress.phase === 'caselaw-download' || progress.phase === 'statutes-index')
  const percent = determinate ? progress.percent : null

  return (
    <div className={styles.running}>
      <p id="corpus-phase-label" className={styles.phaseLabel}>
        {phaseLabel(progress)}
      </p>
      {/* A determinate <progress> exposes value to assistive tech; omitting value makes it
          indeterminate for the short, unquantified reconcile check. aria-labelledby gives
          it an accessible name (what is being downloaded/indexed), not just a bare percent. */}
      <progress
        className={styles.progress}
        data-testid="corpus-progress"
        max={100}
        aria-labelledby="corpus-phase-label"
        {...(percent !== null ? { value: percent, 'aria-valuenow': percent } : {})}
      />
      {percent !== null && (
        <div className={styles.readout}>
          <span data-testid="corpus-percent">{percent}%</span>
          {progress?.phase === 'caselaw-download' && (
            <span data-testid="corpus-eta">{formatEta(progress.etaSeconds)}</span>
          )}
        </div>
      )}
      {/* Polite live region: text changes only at 10% boundaries / phase transitions,
          so a screen reader is kept informed without being flooded. */}
      <p className={styles.srStatus} role="status" aria-live="polite" data-testid="corpus-status">
        {progressAnnouncement(progress)}
      </p>
    </div>
  )
}

function phaseLabel(progress: CorpusProgress | null): string {
  switch (progress?.phase) {
    case 'statutes-index':
      return CORPUS_PHASE_INDEX_LABEL
    case 'reconcile':
      return CORPUS_PHASE_RECONCILE_LABEL
    case 'caselaw-download':
    default:
      return CORPUS_PHASE_DOWNLOAD_LABEL
  }
}
