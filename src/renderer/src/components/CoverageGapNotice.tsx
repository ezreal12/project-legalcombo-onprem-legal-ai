import type { JSX } from 'react'
import type { ResearchCoverageGap } from '../../../shared/rag/research'
import { COVERAGE_GAP_HEADING, COVERAGE_GAP_ALT_HEADING } from '../research/text'
import styles from './CoverageGapNotice.module.css'

export interface CoverageGapNoticeProps {
  readonly result: ResearchCoverageGap
}

/**
 * The honest coverage-gap response (DR-007, PRD-GAP-REQ-001~003) shown in place of
 * an ungrounded guess: the "not found in this corpus" message plus the alternative
 * research destinations to try instead.
 */
export function CoverageGapNotice({ result }: CoverageGapNoticeProps): JSX.Element {
  const { response } = result
  return (
    <section className={styles.notice} aria-label={COVERAGE_GAP_HEADING} data-testid="coverage-gap-notice">
      <h2 className={styles.heading}>{COVERAGE_GAP_HEADING}</h2>
      <p className={styles.message}>{response.message}</p>
      {response.alternativeResources.length > 0 && (
        <>
          <h3 className={styles.altHeading}>{COVERAGE_GAP_ALT_HEADING}</h3>
          <ul className={styles.altList}>
            {response.alternativeResources.map((resource) => (
              <li key={resource.name} className={styles.altItem}>
                <span className={styles.altName}>{resource.name}</span>
                <span className={styles.altDesc}>{resource.description}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
