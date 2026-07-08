import type { JSX } from 'react'
import {
  OFFLINE_STEP_TITLE,
  OFFLINE_STEP_DESCRIPTION,
  OFFLINE_FACT_MODEL,
  OFFLINE_FACT_CORPUS,
  OFFLINE_FACT_RECOVERY,
  OFFLINE_FINISH_LABEL,
} from '../install/wizardText'
import { formatLastUpdated } from '../install/corpusStepView'
import styles from './OfflineReadyStep.module.css'

export interface OfflineReadyStepProps {
  /** ISO timestamp of the completed corpus build, shown as a reassuring "data ready" fact. */
  readonly corpusLastUpdatedAt: string | null
  /** Leave the wizard and enter the main app. */
  readonly onFinish: () => void
}

/**
 * Install-wizard step ⑥ (TASK-027): a purely informational confirmation that the whole install
 * succeeded and the app now works without any internet connection. It restates the three things
 * that are now in place (model installed, corpus ready, recovery code saved) and offers a single
 * keyboard-operable "시작하기" control that hands off to the main app. No IPC of its own.
 */
export function OfflineReadyStep({ corpusLastUpdatedAt, onFinish }: OfflineReadyStepProps): JSX.Element {
  return (
    <section
      className={styles.step}
      aria-labelledby="offline-step-title"
      data-testid="offline-ready-step"
    >
      <h2 id="offline-step-title" className={styles.title}>
        {OFFLINE_STEP_TITLE}
      </h2>
      <p className={styles.description}>{OFFLINE_STEP_DESCRIPTION}</p>

      <ul className={styles.facts}>
        <li className={styles.fact} data-testid="offline-fact-model">
          {OFFLINE_FACT_MODEL}
        </li>
        <li className={styles.fact} data-testid="offline-fact-corpus">
          {OFFLINE_FACT_CORPUS}
          {corpusLastUpdatedAt !== null && (
            <span className={styles.factDetail}> (최종 갱신: {formatLastUpdated(corpusLastUpdatedAt)})</span>
          )}
        </li>
        <li className={styles.fact} data-testid="offline-fact-recovery">
          {OFFLINE_FACT_RECOVERY}
        </li>
      </ul>

      <button type="button" className={styles.finish} data-testid="offline-finish" onClick={onFinish}>
        {OFFLINE_FINISH_LABEL}
      </button>
    </section>
  )
}
