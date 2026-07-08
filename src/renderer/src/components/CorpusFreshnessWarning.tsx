import type { JSX } from 'react'
import { evaluateCorpusStaleness } from '../../../shared/corpus/freshnessConfig'
import { freshnessWarningMessage } from '../research/text'
import styles from './CorpusFreshnessWarning.module.css'

export interface CorpusFreshnessWarningProps {
  readonly lastUpdatedAt: string | null
  /** Injectable clock for tests; defaults to now. */
  readonly now?: Date
}

/**
 * Corpus-staleness warning (PRD-RSCH-REQ-005): shown only when the installed
 * corpus is older than the 100-day threshold. Renders nothing for a fresh or
 * never-built corpus, so it never nags on a healthy install.
 */
export function CorpusFreshnessWarning({
  lastUpdatedAt,
  now = new Date(),
}: CorpusFreshnessWarningProps): JSX.Element | null {
  const staleness = evaluateCorpusStaleness(lastUpdatedAt, now)
  if (!staleness.stale) return null

  return (
    <div className={styles.warning} role="status" data-testid="corpus-freshness-warning">
      <span className={styles.icon} aria-hidden="true">
        ⏳
      </span>
      <span>{freshnessWarningMessage(staleness)}</span>
    </div>
  )
}
