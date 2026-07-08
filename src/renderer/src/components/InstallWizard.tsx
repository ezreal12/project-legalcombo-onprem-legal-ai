import { useCallback, useEffect, useRef, type JSX } from 'react'
import type { InstallWizardController } from '../hooks/useInstallWizard'
import { useDisclaimerState } from '../hooks/useDisclaimerState'
import { useRecoveryState } from '../hooks/useRecoveryState'
import { WIZARD_STEPS, type WizardStep } from '../install/wizardSteps'
import {
  WIZARD_TITLE,
  WIZARD_SCOPE_NOTICE,
  WIZARD_BACK_LABEL,
  WIZARD_NEXT_LABEL,
  WIZARD_STEP_TITLES,
  wizardProgressLabel,
} from '../install/wizardText'
import { HardwareDetectionStep } from './HardwareDetectionStep'
import { ModelVerificationStep } from './ModelVerificationStep'
import { CorpusDownloadStep } from './CorpusDownloadStep'
import { OfflineReadyStep } from './OfflineReadyStep'
import { DisclaimerModal } from './DisclaimerModal'
import { RecoveryCodeDisplay } from './RecoveryCodeDisplay'
import { RecoveryCodeEntry } from './RecoveryCodeEntry'
import styles from './InstallWizard.module.css'

export interface InstallWizardProps {
  readonly controller: InstallWizardController
}

/** Steps whose forward/back navigation is driven by the shell's own Back/Next controls. */
function usesShellNav(step: WizardStep): boolean {
  return step === 'hardware' || step === 'model' || step === 'corpus'
}

/**
 * The DR-008 install wizard shell (TASK-027). Assembles the six existing/new step components in
 * the mandated ①→⑥ order, enforces no-skip via the pure {@link useInstallWizard} state machine,
 * and provides the cross-cutting accessibility: a persistent informational Texas-scope notice
 * (role="note", never a gate), a step progress indicator, a polite live region announcing each
 * transition, and programmatic focus into each freshly-mounted step region so a keyboard user is
 * never stranded. The disclaimer and recovery steps reuse their existing modal components, which
 * own their own focus traps — so the shell deliberately does NOT steal focus on those steps, and
 * their acknowledge/confirm action is itself the advance.
 */
export function InstallWizard({ controller }: InstallWizardProps): JSX.Element {
  const { step, index, total, canBack, canNext, next, back, report, reportAndAdvance, finish } =
    controller
  const stepRegionRef = useRef<HTMLDivElement>(null)

  // Stable identities: the child steps fire these from effects keyed on the callback identity,
  // so recreating them each render would loop (report → re-render → new callback → effect → …).
  const onHardwareReady = useCallback(() => report({ hardwareReady: true }), [report])
  const onModelVerified = useCallback(() => report({ modelVerified: true }), [report])
  const onCorpusComplete = useCallback(() => report({ corpusComplete: true }), [report])
  const onAcknowledged = useCallback(() => reportAndAdvance({ acknowledged: true }), [reportAndAdvance])
  const onRecoveryDone = useCallback(() => reportAndAdvance({ recoveryDone: true }), [reportAndAdvance])

  // Runs on mount AND on every subsequent index/step change (React effects always fire on
  // mount), so the very first step gets the same focus/announcement treatment as later
  // transitions — no manual prevIndex bookkeeping needed.
  useEffect(() => {
    // Modal steps (disclaimer/recovery) set their own initial focus; don't fight their trap.
    if (step !== 'disclaimer' && step !== 'recovery') {
      stepRegionRef.current?.focus()
    }
  }, [index, step])

  return (
    <div className={styles.wizard} data-testid="install-wizard">
      <h1 className={styles.title}>{WIZARD_TITLE}</h1>

      {/* PRD-OBD-REQ-002: informational scope notice. role="note" (NOT a dialog/gate) so it
          informs without ever blocking progress or requiring acknowledgement. */}
      <aside
        className={styles.scopeNotice}
        role="note"
        aria-label="포함 범위 안내"
        data-testid="wizard-scope-notice"
      >
        {WIZARD_SCOPE_NOTICE}
      </aside>

      <ol className={styles.progress} data-testid="wizard-progress">
        {WIZARD_STEPS.map((s, i) => (
          <li
            key={s}
            className={i === index ? styles.progressCurrent : styles.progressItem}
            aria-current={i === index ? 'step' : undefined}
          >
            {WIZARD_STEP_TITLES[s]}
          </li>
        ))}
      </ol>

      {/* Polite live region: announces the coarse step transition without reading the whole
          step body. Text changes on every advance/back, so a screen reader stays oriented. */}
      <p className={styles.transition} role="status" aria-live="polite" data-testid="wizard-transition">
        {wizardProgressLabel(index, total)} · {WIZARD_STEP_TITLES[step]}
      </p>

      <div className={styles.stepRegion} ref={stepRegionRef} tabIndex={-1} data-testid="wizard-step-region">
        <WizardStepBody
          controller={controller}
          onHardwareReady={onHardwareReady}
          onModelVerified={onModelVerified}
          onCorpusComplete={onCorpusComplete}
          onAcknowledged={onAcknowledged}
          onRecoveryDone={onRecoveryDone}
          onFinish={finish}
        />
      </div>

      {usesShellNav(step) && (
        <div className={styles.nav}>
          {canBack && (
            <button type="button" className={styles.back} data-testid="wizard-back" onClick={back}>
              {WIZARD_BACK_LABEL}
            </button>
          )}
          <button
            type="button"
            className={styles.next}
            data-testid="wizard-next"
            disabled={!canNext}
            onClick={next}
          >
            {WIZARD_NEXT_LABEL}
          </button>
        </div>
      )}
    </div>
  )
}

interface WizardStepBodyProps {
  readonly controller: InstallWizardController
  readonly onHardwareReady: () => void
  readonly onModelVerified: () => void
  readonly onCorpusComplete: () => void
  readonly onAcknowledged: () => void
  readonly onRecoveryDone: () => void
  readonly onFinish: () => void
}

function WizardStepBody({
  controller,
  onHardwareReady,
  onModelVerified,
  onCorpusComplete,
  onAcknowledged,
  onRecoveryDone,
  onFinish,
}: WizardStepBodyProps): JSX.Element | null {
  switch (controller.step) {
    case 'hardware':
      return <HardwareDetectionStep onReady={onHardwareReady} />
    case 'model':
      return <ModelVerificationStep onVerified={onModelVerified} />
    case 'corpus':
      return <CorpusDownloadStep onComplete={onCorpusComplete} />
    case 'disclaimer':
      return <DisclaimerWizardStep onAcknowledged={onAcknowledged} />
    case 'recovery':
      return <RecoveryWizardStep onDone={onRecoveryDone} />
    case 'offline':
      return (
        <OfflineReadyStep corpusLastUpdatedAt={controller.corpusLastUpdatedAt} onFinish={onFinish} />
      )
  }
}

/**
 * Disclaimer step (④): reuses TASK-004's {@link DisclaimerModal} (role=dialog, aria-modal,
 * single control, own focus trap). Acknowledging IS the advance; if already acknowledged on
 * mount, the effect advances immediately.
 */
function DisclaimerWizardStep({ onAcknowledged }: { onAcknowledged: () => void }): JSX.Element | null {
  const { status, acknowledge } = useDisclaimerState()

  useEffect(() => {
    if (status === 'acknowledged') onAcknowledged()
  }, [status, onAcknowledged])

  if (status === 'required') {
    return <DisclaimerModal onAcknowledge={() => void acknowledge()} />
  }
  return null
}

/**
 * Recovery step (⑤): reuses TASK-003's display → confirm dialogs (each aria-modal with its own
 * focus trap). Reaching `done` (code confirmed, or already issued on a prior run) IS the advance.
 */
function RecoveryWizardStep({ onDone }: { onDone: () => void }): JSX.Element | null {
  const { status, code, proceedToConfirm, confirm } = useRecoveryState()

  useEffect(() => {
    if (status === 'done') onDone()
  }, [status, onDone])

  if (status === 'display' && code !== null) {
    return <RecoveryCodeDisplay code={code} onSaved={proceedToConfirm} />
  }
  if (status === 'confirm') {
    return <RecoveryCodeEntry onSubmit={confirm} />
  }
  return null
}
