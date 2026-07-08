import { useEffect, useId, useRef, useState, type FormEvent, type JSX } from 'react'
import {
  RECOVERY_CONFIRM_TITLE,
  RECOVERY_CONFIRM_BODY,
  RECOVERY_INPUT_LABEL,
  RECOVERY_CONFIRM_LABEL,
  RECOVERY_VERIFYING_LABEL,
} from '../recovery/text'
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap'
import styles from './RecoveryCode.module.css'

const TITLE_ID = 'recovery-entry-title'
const BODY_ID = 'recovery-entry-body'

export interface RecoveryCodeEntryProps {
  /** Verify the entered code; resolves to an error message, or null on success. */
  readonly onSubmit: (code: string) => Promise<string | null>
}

/**
 * Recovery-code re-entry (DR-004 slot ②) — the screen used to confirm the code
 * was saved, and the same flow that unwraps the DEK when the OS credential store
 * is lost. Accessibility contract: labelled dialog, an explicitly `<label>`-ed
 * input that takes initial focus (fully keyboard operable), and an
 * `aria-live="assertive"` error region so a wrong code is announced to screen
 * readers the instant it is reported. A Tab/Shift+Tab focus trap and
 * restore-on-unmount (via {@link useDialogFocusTrap}) enforce the
 * `aria-modal="true"` contract, matching DisclaimerModal.tsx.
 */
export function RecoveryCodeEntry({ onSubmit }: RecoveryCodeEntryProps): JSX.Element {
  const inputId = useId()
  const errorId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const { dialogRef, handleKeyDown } = useDialogFocusTrap<HTMLDivElement>()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const message = await onSubmit(value)
    if (message !== null) {
      setError(message)
      setBusy(false)
      inputRef.current?.focus()
    }
    // On success the parent unmounts this screen, so no further state update.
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
          {RECOVERY_CONFIRM_TITLE}
        </h2>
        <p id={BODY_ID} className={styles.body}>
          {RECOVERY_CONFIRM_BODY}
        </p>
        <form onSubmit={(e) => void handleSubmit(e)} className={styles.form}>
          <label htmlFor={inputId} className={styles.label}>
            {RECOVERY_INPUT_LABEL}
          </label>
          <input
            id={inputId}
            ref={inputRef}
            type="text"
            className={styles.input}
            value={value}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error !== null}
            aria-describedby={error !== null ? errorId : undefined}
            onChange={(e) => setValue(e.target.value)}
            data-testid="recovery-code-input"
          />
          {/* aria-live region is always mounted so a screen reader picks up the change. */}
          <p
            id={errorId}
            role="alert"
            aria-live="assertive"
            className={styles.error}
            data-testid="recovery-error"
          >
            {error ?? ''}
          </p>
          <div className={styles.actions}>
            <button
              type="submit"
              className={styles.primary}
              disabled={busy}
              data-testid="recovery-confirm"
            >
              {busy ? RECOVERY_VERIFYING_LABEL : RECOVERY_CONFIRM_LABEL}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
