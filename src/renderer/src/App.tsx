import type { JSX } from 'react'
import { DisclaimerGate } from './components/DisclaimerGate'
import { DisclaimerBanner } from './components/DisclaimerBanner'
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
          <DisclaimerBanner />
        </main>
        <RecoverySetup />
      </DisclaimerGate>
    </>
  )
}
