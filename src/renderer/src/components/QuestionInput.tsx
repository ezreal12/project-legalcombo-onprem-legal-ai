import { useId, useState, type FormEvent, type JSX } from 'react'
import { QUESTION_INPUT_LABEL, QUESTION_INPUT_PLACEHOLDER, ASK_BUTTON_LABEL } from '../research/text'
import styles from './QuestionInput.module.css'

export interface QuestionInputProps {
  readonly onAsk: (question: string) => void
  /** True while a run is in flight — the submit control is suppressed, not disabled,
   *  so focus is never stolen mid-announcement. */
  readonly busy?: boolean
}

/**
 * Accessible question entry for the research workspace. A real <form> with an
 * explicitly-labeled <input> (label `htmlFor` → input `id`), so it is fully
 * keyboard operable: Tab to the field, type, Enter submits (native form submit).
 * Empty/whitespace-only questions are ignored.
 */
export function QuestionInput({ onAsk, busy = false }: QuestionInputProps): JSX.Element {
  const inputId = useId()
  const [value, setValue] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const trimmed = value.trim()
    if (trimmed.length === 0) return
    onAsk(trimmed)
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} data-testid="question-form">
      <label htmlFor={inputId} className={styles.label}>
        {QUESTION_INPUT_LABEL}
      </label>
      <div className={styles.row}>
        <input
          id={inputId}
          type="text"
          className={styles.input}
          placeholder={QUESTION_INPUT_PLACEHOLDER}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          data-testid="question-input"
        />
        {!busy && (
          <button type="submit" className={styles.button} data-testid="ask-button">
            {ASK_BUTTON_LABEL}
          </button>
        )}
      </div>
    </form>
  )
}
