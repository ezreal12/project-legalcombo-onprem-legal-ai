import { useCallback, useEffect, useRef, useState } from 'react'
import {
  WIZARD_STEPS,
  canAdvance,
  canGoBack,
  nextIndex,
  backIndex,
  computeInitialStep,
  stepIndex,
  isOnboardingComplete,
  type WizardStep,
  type WizardSignals,
} from '../install/wizardSteps'

const INITIAL_SIGNALS: WizardSignals = {
  hardwareReady: false,
  modelVerified: false,
  corpusComplete: false,
  acknowledged: false,
  recoveryDone: false,
}

export interface InstallWizardController {
  /** True until the persisted onboarding signals have been read on mount. */
  readonly loading: boolean
  /** Plain-language message set when the mount-time signal read fails; null otherwise. While
   *  set, the wizard itself is not shown — the shell renders a recoverable error view instead. */
  readonly loadError: string | null
  /** Re-attempts the mount-time signal read after a failure. */
  readonly retry: () => void
  /** True when onboarding is finished — either already complete on mount, or the user
   *  reached and confirmed the final offline-ready step. App renders the main app instead. */
  readonly onboardingComplete: boolean
  readonly step: WizardStep
  readonly index: number
  readonly total: number
  readonly signals: WizardSignals
  /** ISO timestamp of a previously-completed corpus build (from the mount read), or null. */
  readonly corpusLastUpdatedAt: string | null
  /** Whether the shell's Back control is available (only from model/corpus). */
  readonly canBack: boolean
  /** Whether the current step is complete and the shell's Next control may advance. */
  readonly canNext: boolean
  /** Advance one step if the current step is complete (no-op otherwise). */
  readonly next: () => void
  /** Go back one step if allowed (no-op otherwise). */
  readonly back: () => void
  /** Record step-completion signal(s) without moving (enables the shell's Next). */
  readonly report: (partial: Partial<WizardSignals>) => void
  /** Record signal(s) and advance in the same tick (forward-only steps: disclaimer/recovery). */
  readonly reportAndAdvance: (partial: Partial<WizardSignals>) => void
  /** Finish onboarding from the offline-ready step and hand off to the main app. */
  readonly finish: () => void
}

/**
 * Orchestrates the six-step DR-008 install wizard (TASK-027). Reads the three persisted
 * onboarding signals on mount (disclaimer / recovery / corpus IPC), derives whether onboarding
 * is already complete and — if not — where to resume, then drives the pure {@link wizardSteps}
 * state machine. Signals are mirrored into a ref so `next()`/`reportAndAdvance()` always decide
 * against the latest values, never a stale React snapshot. If the mount-time read itself fails
 * (any of the three IPC calls rejects/throws), `loadError` is set with a plain-language message
 * instead of leaving the caller stuck on `loading: true` forever; `retry()` re-attempts it.
 */
export function useInstallWizard(): InstallWizardController {
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)
  const [index, setIndex] = useState(0)
  const [signals, setSignals] = useState<WizardSignals>(INITIAL_SIGNALS)
  const [corpusLastUpdatedAt, setCorpusLastUpdatedAt] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const signalsRef = useRef(signals)
  signalsRef.current = signals

  useEffect(() => {
    let active = true
    void Promise.all([
      window.appShell.disclaimer.get(),
      window.appShell.recovery.status(),
      window.appShell.corpus.getState(),
    ])
      .then(([disclaimer, recovery, corpus]) => {
        if (!active) return
        const persisted: WizardSignals = {
          ...INITIAL_SIGNALS,
          acknowledged: disclaimer.acknowledged,
          recoveryDone: recovery.issued,
          corpusComplete: corpus.phase === 'complete',
        }
        signalsRef.current = persisted
        setSignals(persisted)
        setCorpusLastUpdatedAt(corpus.lastUpdatedAt)
        if (isOnboardingComplete(persisted)) {
          setFinished(true)
        } else {
          setIndex(stepIndex(computeInitialStep(persisted)))
        }
        setLoadError(null)
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setLoadError('설치 정보를 불러오지 못했습니다. 다시 시도해 주세요.')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadToken])

  const retry = useCallback(() => {
    setLoadError(null)
    setLoading(true)
    setReloadToken((t) => t + 1)
  }, [])

  const report = useCallback((partial: Partial<WizardSignals>) => {
    signalsRef.current = { ...signalsRef.current, ...partial }
    setSignals(signalsRef.current)
  }, [])

  const next = useCallback(() => setIndex((i) => nextIndex(i, signalsRef.current)), [])
  const back = useCallback(() => setIndex((i) => backIndex(i)), [])

  const reportAndAdvance = useCallback(
    (partial: Partial<WizardSignals>) => {
      signalsRef.current = { ...signalsRef.current, ...partial }
      setSignals(signalsRef.current)
      setIndex((i) => nextIndex(i, signalsRef.current))
    },
    [],
  )

  const finish = useCallback(() => setFinished(true), [])

  const step = WIZARD_STEPS[index]
  return {
    loading,
    loadError,
    retry,
    onboardingComplete: finished,
    step,
    index,
    total: WIZARD_STEPS.length,
    signals,
    corpusLastUpdatedAt,
    canBack: canGoBack(index),
    canNext: canAdvance(step, signals),
    next,
    back,
    report,
    reportAndAdvance,
    finish,
  }
}
