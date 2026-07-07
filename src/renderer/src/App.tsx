import type { JSX } from 'react'
import { DisclaimerGate } from './components/DisclaimerGate'
import { DisclaimerBanner } from './components/DisclaimerBanner'
import { RecoverySetup } from './components/RecoverySetup'

export function App(): JSX.Element {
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
