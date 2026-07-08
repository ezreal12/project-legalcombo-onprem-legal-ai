import { describe, it, expect } from 'vitest'
import {
  WIZARD_STEPS,
  canAdvance,
  canGoBack,
  nextIndex,
  backIndex,
  computeInitialStep,
  stepIndex,
  isOnboardingComplete,
  type WizardSignals,
} from '../../../src/renderer/src/install/wizardSteps'

const ALL_TRUE: WizardSignals = {
  hardwareReady: true,
  modelVerified: true,
  corpusComplete: true,
  acknowledged: true,
  recoveryDone: true,
}

const NONE: WizardSignals = {
  hardwareReady: false,
  modelVerified: false,
  corpusComplete: false,
  acknowledged: false,
  recoveryDone: false,
}

describe('WIZARD_STEPS order (DR-008)', () => {
  it('is exactly hardware→model→corpus→disclaimer→recovery→offline', () => {
    expect(WIZARD_STEPS).toEqual([
      'hardware',
      'model',
      'corpus',
      'disclaimer',
      'recovery',
      'offline',
    ])
  })
})

describe('canAdvance — each step gates on its own completion signal', () => {
  it('hardware advances once the report has loaded (even on insufficient tier)', () => {
    expect(canAdvance('hardware', { ...NONE, hardwareReady: false })).toBe(false)
    expect(canAdvance('hardware', { ...NONE, hardwareReady: true })).toBe(true)
  })

  it('model advances only when verification succeeded', () => {
    expect(canAdvance('model', { ...NONE, modelVerified: false })).toBe(false)
    expect(canAdvance('model', { ...NONE, modelVerified: true })).toBe(true)
  })

  it('corpus advances only when the build completed', () => {
    expect(canAdvance('corpus', { ...NONE, corpusComplete: false })).toBe(false)
    expect(canAdvance('corpus', { ...NONE, corpusComplete: true })).toBe(true)
  })

  it('disclaimer advances only when acknowledged', () => {
    expect(canAdvance('disclaimer', { ...NONE, acknowledged: false })).toBe(false)
    expect(canAdvance('disclaimer', { ...NONE, acknowledged: true })).toBe(true)
  })

  it('recovery advances only when the recovery code flow is done', () => {
    expect(canAdvance('recovery', { ...NONE, recoveryDone: false })).toBe(false)
    expect(canAdvance('recovery', { ...NONE, recoveryDone: true })).toBe(true)
  })

  it('offline is terminal — it never advances', () => {
    expect(canAdvance('offline', ALL_TRUE)).toBe(false)
  })
})

describe('nextIndex — enforces the no-skip acceptance criterion', () => {
  it('does not advance when the current step is incomplete', () => {
    // On step 0 (hardware) with no signals, next() stays put.
    expect(nextIndex(0, NONE)).toBe(0)
  })

  it('advances exactly one step when the current step is complete', () => {
    expect(nextIndex(0, { ...NONE, hardwareReady: true })).toBe(1)
  })

  it('cannot jump past an incomplete middle step', () => {
    // At model (index 1) with model NOT verified, cannot reach corpus.
    expect(nextIndex(1, { ...ALL_TRUE, modelVerified: false })).toBe(1)
  })

  it('never advances past the final step', () => {
    const last = WIZARD_STEPS.length - 1
    expect(nextIndex(last, ALL_TRUE)).toBe(last)
  })
})

describe('back navigation — only failure-capable steps may return', () => {
  it('permits Back from model and corpus (their operations can fail)', () => {
    expect(canGoBack(stepIndex('model'))).toBe(true)
    expect(canGoBack(stepIndex('corpus'))).toBe(true)
  })

  it('forbids Back from hardware (first), disclaimer, recovery and offline (forward-only)', () => {
    expect(canGoBack(stepIndex('hardware'))).toBe(false)
    expect(canGoBack(stepIndex('disclaimer'))).toBe(false)
    expect(canGoBack(stepIndex('recovery'))).toBe(false)
    expect(canGoBack(stepIndex('offline'))).toBe(false)
  })

  it('backIndex moves model→hardware and corpus→model, and is a no-op elsewhere', () => {
    expect(backIndex(stepIndex('model'))).toBe(stepIndex('hardware'))
    expect(backIndex(stepIndex('corpus'))).toBe(stepIndex('model'))
    expect(backIndex(stepIndex('disclaimer'))).toBe(stepIndex('disclaimer'))
  })
})

describe('computeInitialStep — resume across relaunch', () => {
  it('starts at hardware when the corpus is not yet complete', () => {
    expect(computeInitialStep({ ...ALL_TRUE, corpusComplete: false })).toBe('hardware')
  })

  it('resumes at disclaimer when corpus is done but not acknowledged', () => {
    expect(
      computeInitialStep({ ...ALL_TRUE, corpusComplete: true, acknowledged: false }),
    ).toBe('disclaimer')
  })

  it('resumes at recovery when acknowledged but recovery not yet issued', () => {
    expect(
      computeInitialStep({
        ...ALL_TRUE,
        corpusComplete: true,
        acknowledged: true,
        recoveryDone: false,
      }),
    ).toBe('recovery')
  })
})

describe('isOnboardingComplete — derived purely from three persisted signals', () => {
  it('is complete only when acknowledged, recovery issued and corpus built', () => {
    expect(isOnboardingComplete(ALL_TRUE)).toBe(true)
  })

  it('is incomplete if any of the three is missing', () => {
    expect(isOnboardingComplete({ ...ALL_TRUE, acknowledged: false })).toBe(false)
    expect(isOnboardingComplete({ ...ALL_TRUE, recoveryDone: false })).toBe(false)
    expect(isOnboardingComplete({ ...ALL_TRUE, corpusComplete: false })).toBe(false)
  })

  it('ignores hardware/model signals (they are transient, not persisted)', () => {
    expect(isOnboardingComplete({ ...ALL_TRUE, hardwareReady: false, modelVerified: false })).toBe(
      true,
    )
  })
})
