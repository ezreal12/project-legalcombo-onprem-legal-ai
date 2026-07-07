import type { JSX } from 'react'
import { DisclaimerGate } from './components/DisclaimerGate'
import { DisclaimerBanner } from './components/DisclaimerBanner'

export function App(): JSX.Element {
  return (
    <>
      {/* App-title is always-visible shell chrome and stays outside the gate. */}
      <h1 data-testid="app-title">LegalCombo</h1>
      <DisclaimerGate>
        <main data-testid="main-content" tabIndex={-1}>
          <DisclaimerBanner />
        </main>
      </DisclaimerGate>
    </>
  )
}
