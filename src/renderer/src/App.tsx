import type { JSX } from 'react'
import { DisclaimerGate } from './components/DisclaimerGate'
import { DisclaimerBanner } from './components/DisclaimerBanner'
import { HardwareDetectionStep } from './components/HardwareDetectionStep'
import { CorpusDownloadStep } from './components/CorpusDownloadStep'
import { MatterWorkspace } from './components/MatterWorkspace'
import { ResearchWorkspace } from './components/ResearchWorkspace'
import { ReportProblem } from './components/ReportProblem'
import { RecoverySetup } from './components/RecoverySetup'
import { DisasterRecovery } from './components/DisasterRecovery'
import { isDisasterRecoveryMode } from './recovery/isDisasterRecoveryMode'

export function App(): JSX.Element {
  // The main process routes here (instead of the normal renderer target) when
  // bootstrap() failed because the OS credential store (slot ①) is
  // unavailable/lost but a recovery code was issued (DR-004 slot ②). Nothing
  // else in the app -- not even the disclaimer gate -- is reachable in this
  // mode; recovering the DEK is the only thing the user can do.
  if (isDisasterRecoveryMode(window.location.search)) {
    return <DisasterRecovery />
  }

  return (
    <>
      {/* App-title is always-visible shell chrome and stays outside the gate. */}
      <h1 data-testid="app-title">LegalCombo</h1>
      {/* The legal disclaimer is the sole hard first-run gate. Once acknowledged,
          the content mounts and recovery-code setup floats above it as an overlay. */}
      <DisclaimerGate>
        <main data-testid="main-content" tabIndex={-1}>
          {/* Persistent "not legal advice" banner — shown once here so it is present on
              every answer screen below (PRD-DISC-REQ-002), including the research workspace. */}
          <DisclaimerBanner />
          {/* Standalone install steps. TASK-027 will lift these into the DR-008 wizard sequence. */}
          <HardwareDetectionStep />
          <CorpusDownloadStep />
          {/* Matter document upload (TASK-021). Minimal matter selection here; the
              full matter-management UI is TASK-022. */}
          <MatterWorkspace />
          {/* M3 hero workflow (TASK-016): question → search-scope → grounded answer with
              clickable local-source citations, or an honest coverage-gap notice. */}
          <ResearchWorkspace />
        </main>
        {/* Report-a-problem lives inside the acknowledged app shell, not on the first-run
            gate: the disclaimer screen must expose only its single acknowledge control
            (TASK-004 compliance). Once acknowledged it is present on every screen. */}
        <ReportProblem />
        <RecoverySetup />
      </DisclaimerGate>
    </>
  )
}
