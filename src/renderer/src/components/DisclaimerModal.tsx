import { useEffect, useRef, type JSX } from 'react'
import {
  DISCLAIMER_MODAL_TITLE,
  DISCLAIMER_MODAL_BODY,
  ACKNOWLEDGE_LABEL,
} from '../disclaimer/text'
import styles from './DisclaimerModal.module.css'

const TITLE_ID = 'disclaimer-modal-title'
const BODY_ID = 'disclaimer-modal-body'

export interface DisclaimerModalProps {
  readonly onAcknowledge: () => void
}

/**
 * First-run disclaimer dialog. Accessible modal contract:
 * `role="dialog"` + `aria-modal="true"`, labelled/described by its title/body, initial focus on
 * the sole control (the Acknowledge button), a Tab/Shift+Tab focus trap, and focus restored to
 * the pre-open element on unmount. Esc is a deliberate no-op — it must NOT bypass the gate.
 *
 * The Acknowledge button is the ONLY interactive control: no checkbox, no text input, no
 * identity/credential field. Enter/Space on the focused button acknowledges (native behaviour).
 */
export function DisclaimerModal({ onAcknowledge }: DisclaimerModalProps): JSX.Element {
  const dialogRef = useRef<HTMLDivElement>(null)
  const acknowledgeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const origin = document.activeElement as HTMLElement | null
    acknowledgeRef.current?.focus()
    return () => origin?.focus?.()
  }, [])

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== 'Tab') return
    const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    if (!focusables || focusables.length === 0) return

    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const activeEl = document.activeElement

    if (event.shiftKey && activeEl === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && activeEl === last) {
      event.preventDefault()
      first.focus()
    }
  }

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
          {DISCLAIMER_MODAL_TITLE}
        </h2>
        <p id={BODY_ID} className={styles.body}>
          {DISCLAIMER_MODAL_BODY}
        </p>
        <div className={styles.actions}>
          <button
            ref={acknowledgeRef}
            type="button"
            className={styles.acknowledge}
            onClick={onAcknowledge}
          >
            {ACKNOWLEDGE_LABEL}
          </button>
        </div>
      </div>
    </div>
  )
}
