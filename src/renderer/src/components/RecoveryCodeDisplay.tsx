import { useEffect, useRef, type JSX } from 'react'
import {
  RECOVERY_DISPLAY_TITLE,
  RECOVERY_DISPLAY_BODY,
  RECOVERY_SAVED_LABEL,
} from '../recovery/text'
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap'
import styles from './RecoveryCode.module.css'

const TITLE_ID = 'recovery-display-title'
const BODY_ID = 'recovery-display-body'

export interface RecoveryCodeDisplayProps {
  readonly code: string
  readonly onSaved: () => void
}

/**
 * One-time recovery-code display (DR-004 slot ②). The code is shown exactly once
 * and is never persisted in plaintext. Accessibility contract:
 * `role="dialog"` + `aria-modal`, labelled/described by its title/body, the code
 * lives in an `aria-live="polite"` region so a screen reader announces it when it
 * appears, and initial focus lands on the sole "I have saved it" control so the
 * whole screen is reachable and operable by keyboard alone. A Tab/Shift+Tab
 * focus trap and restore-on-unmount (via {@link useDialogFocusTrap}) enforce the
 * `aria-modal="true"` contract, matching DisclaimerModal.tsx.
 */
export function RecoveryCodeDisplay({ code, onSaved }: RecoveryCodeDisplayProps): JSX.Element {
  const savedRef = useRef<HTMLButtonElement>(null)
  const { dialogRef, handleKeyDown } = useDialogFocusTrap<HTMLDivElement>()

  useEffect(() => {
    savedRef.current?.focus()
  }, [])

  return (
    <div className={styles.overlay}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        aria-describedby={BODY_ID}
        className={styles.dialog}
        onKeyDown={handleKeyDown}
      >
        <h2 id={TITLE_ID} className={styles.title}>
          {RECOVERY_DISPLAY_TITLE}
        </h2>
        <p id={BODY_ID} className={styles.body}>
          {RECOVERY_DISPLAY_BODY}
        </p>
        <output
          className={styles.code}
          aria-live="polite"
          aria-label="Recovery code"
          data-testid="recovery-code-value"
        >
          {code}
        </output>
        <div className={styles.actions}>
          <button
            ref={savedRef}
            type="button"
            className={styles.primary}
            onClick={onSaved}
            data-testid="recovery-saved"
          >
            {RECOVERY_SAVED_LABEL}
          </button>
        </div>
      </div>
    </div>
  )
}
