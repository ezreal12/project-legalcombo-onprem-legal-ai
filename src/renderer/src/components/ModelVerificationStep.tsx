import { useEffect, type JSX } from 'react'
import { useModelVerification } from '../hooks/useModelVerification'
import {
  summarizeModelVerification,
  type ModelVerificationView,
} from '../../../shared/llm/bundledModelVerification'
import {
  MODEL_STEP_TITLE,
  MODEL_STEP_DESCRIPTION,
  MODEL_VERIFYING_LABEL,
  MODEL_RETRY_LABEL,
} from '../install/wizardText'
import styles from './ModelVerificationStep.module.css'

export interface ModelVerificationStepProps {
  /** Fired once verification succeeds, so the wizard can enable/advance past this step. */
  readonly onVerified?: () => void
}

/**
 * Install-wizard step ② (TASK-027): the one genuinely new step. Confirms the bundled answer +
 * embedding GGUFs are present on disk (TASK-025 packaged them; no verification UI existed yet).
 * Auto-verifies on mount, reports success upward, and on a missing file shows a plain-language,
 * screen-reader-announced error with a Retry control. Self-contained (owns its hook + copy).
 */
export function ModelVerificationStep({ onVerified }: ModelVerificationStepProps): JSX.Element {
  const { verifying, result, retry } = useModelVerification()
  const view = result ? summarizeModelVerification(result) : null

  useEffect(() => {
    if (view?.ok) onVerified?.()
  }, [view?.ok, onVerified])

  return <ModelVerificationStepView verifying={verifying} view={view} onRetry={retry} />
}

export interface ModelVerificationStepViewProps {
  readonly verifying: boolean
  /** null while the first verification is still in flight. */
  readonly view: ModelVerificationView | null
  readonly onRetry: () => void
}

/** Pure render for a given verification state — no IPC, so it is unit-testable in isolation. */
export function ModelVerificationStepView({
  verifying,
  view,
  onRetry,
}: ModelVerificationStepViewProps): JSX.Element {
  return (
    <section
      className={styles.step}
      aria-labelledby="model-step-title"
      data-testid="model-verification-step"
    >
      <h2 id="model-step-title" className={styles.title}>
        {MODEL_STEP_TITLE}
      </h2>
      <p className={styles.description}>{MODEL_STEP_DESCRIPTION}</p>

      {verifying || view === null ? (
        <p className={styles.verifying} role="status" aria-live="polite" data-testid="model-verifying">
          {MODEL_VERIFYING_LABEL}
        </p>
      ) : view.ok ? (
        <p className={styles.verified} role="status" aria-live="polite" data-testid="model-verified">
          {view.message}
        </p>
      ) : (
        <div className={styles.errorBox}>
          <div className={styles.error} role="alert" aria-live="assertive" data-testid="model-error">
            <p className={styles.errorHeadline}>{view.message}</p>
            <ul className={styles.missingList}>
              {view.missing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <button type="button" className={styles.action} data-testid="model-retry" onClick={onRetry}>
            {MODEL_RETRY_LABEL}
          </button>
        </div>
      )}
    </section>
  )
}
