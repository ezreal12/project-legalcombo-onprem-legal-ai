/**
 * Pure state machine for the six-step DR-008 install wizard (TASK-027). No React, no IPC,
 * no DOM — every function is a total mapping from (index/step, signals) to a decision, so
 * the two hardest acceptance criteria (exact ordering + no-skip, and safe back-navigation
 * after a failure) are exhaustively unit-testable without launching Electron.
 *
 * The heart of the "임의 건너뛰기 불가능" (no arbitrary skipping) AC lives here: {@link nextIndex}
 * advances by exactly one step and ONLY when the current step's own completion signal is set.
 */

export type WizardStep =
  | 'hardware'
  | 'model'
  | 'corpus'
  | 'disclaimer'
  | 'recovery'
  | 'offline'

/** Canonical DR-008 order. The renderer maps an index into this array to a step. */
export const WIZARD_STEPS: readonly WizardStep[] = [
  'hardware',
  'model',
  'corpus',
  'disclaimer',
  'recovery',
  'offline',
] as const

/**
 * Completion signals for each step, sourced from the existing per-feature hooks/IPC. Only
 * `corpusComplete`, `acknowledged` and `recoveryDone` are persisted across relaunches; the
 * hardware/model signals are transient (re-derived on every launch) and never gate resume.
 */
export interface WizardSignals {
  /** Hardware detection report has loaded (advances even on an insufficient tier + warning). */
  readonly hardwareReady: boolean
  /** Bundled-model verification returned ok === true. */
  readonly modelVerified: boolean
  /** Corpus download + index build reached phase 'complete'. */
  readonly corpusComplete: boolean
  /** Legal disclaimer acknowledged. */
  readonly acknowledged: boolean
  /** One-time recovery code issued and confirmed. */
  readonly recoveryDone: boolean
}

/** Index of a step in {@link WIZARD_STEPS}. */
export function stepIndex(step: WizardStep): number {
  return WIZARD_STEPS.indexOf(step)
}

/** Whether the given step is satisfied and the wizard may move forward off it. */
export function canAdvance(step: WizardStep, signals: WizardSignals): boolean {
  switch (step) {
    case 'hardware':
      return signals.hardwareReady
    case 'model':
      return signals.modelVerified
    case 'corpus':
      return signals.corpusComplete
    case 'disclaimer':
      return signals.acknowledged
    case 'recovery':
      return signals.recoveryDone
    case 'offline':
      // Terminal: leaving the wizard is `onFinish`, not an advance to another step.
      return false
  }
}

/**
 * The next index after a forward request. Enforces no-skip: returns the same index unless the
 * current step is complete AND there is a step to advance to. Never advances more than one step.
 */
export function nextIndex(index: number, signals: WizardSignals): number {
  if (index >= WIZARD_STEPS.length - 1) return index
  return canAdvance(WIZARD_STEPS[index], signals) ? index + 1 : index
}

/**
 * Whether Back is allowed from the given index. Only the two steps whose operations can FAIL
 * — model verification and corpus download — may return (to hardware / model respectively).
 * hardware is the first step; disclaimer/recovery/offline are deliberately forward-only so
 * they never re-mount TASK-004/003's single-control dialogs behind a Back button.
 */
export function canGoBack(index: number): boolean {
  const step = WIZARD_STEPS[index]
  return step === 'model' || step === 'corpus'
}

/** The index after a Back request — one step earlier when allowed, otherwise unchanged. */
export function backIndex(index: number): number {
  return canGoBack(index) ? index - 1 : index
}

/**
 * Where a relaunch should resume the wizard. Because onboarding completion is derived purely
 * from the three persisted signals, an interrupted install picks up at the earliest unfinished
 * milestone: corpus not built → restart from hardware; built but not acknowledged → disclaimer;
 * acknowledged but no recovery code → recovery. (When all three hold the wizard is not shown.)
 */
export function computeInitialStep(signals: WizardSignals): WizardStep {
  if (!signals.corpusComplete) return 'hardware'
  if (!signals.acknowledged) return 'disclaimer'
  if (!signals.recoveryDone) return 'recovery'
  return 'offline'
}

/**
 * Onboarding is complete — and the wizard should be skipped entirely — exactly when all three
 * persisted milestones hold. No new persisted flag is introduced; this is a pure derivation of
 * the disclaimer, recovery and corpus IPC signals the app already exposes.
 */
export function isOnboardingComplete(signals: WizardSignals): boolean {
  return signals.acknowledged && signals.recoveryDone && signals.corpusComplete
}
