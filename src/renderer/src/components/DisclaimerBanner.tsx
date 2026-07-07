import type { JSX } from 'react'
import { DISCLAIMER_BANNER_TEXT } from '../disclaimer/text'
import styles from './DisclaimerBanner.module.css'

/**
 * Persistent "not legal advice" banner shown on every answer screen. Standalone and purely
 * presentational — reads only the canonical `DISCLAIMER_BANNER_TEXT` with no dependency on the
 * gate, modal, or IPC — so M3 answer screens (TASK-014/015/016) can import and render it directly.
 */
export function DisclaimerBanner(): JSX.Element {
  return (
    <aside className={styles.banner} role="note" aria-label="Legal disclaimer" data-testid="disclaimer-banner">
      <span className={styles.icon} aria-hidden="true">
        ⚠
      </span>
      <span>{DISCLAIMER_BANNER_TEXT}</span>
    </aside>
  )
}
