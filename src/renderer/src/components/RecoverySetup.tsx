import { useEffect, useRef, type JSX } from 'react'
import { useRecoveryState } from '../hooks/useRecoveryState'
import { RecoveryCodeDisplay } from './RecoveryCodeDisplay'
import { RecoveryCodeEntry } from './RecoveryCodeEntry'

/**
 * First-run recovery-code setup (DR-004 slot ②), presented as a modal overlay on
 * top of the acknowledged app content: display the one-time code → confirm it was
 * saved by re-entering it. Renders nothing once a code has been issued (this run
 * or a prior one), so on every normal launch it is inert. It is an overlay rather
 * than a hard gate because the encrypted store is already online by this point —
 * the legal disclaimer remains the sole hard first-run gate.
 *
 * On confirm -> done, the dialog that held keyboard focus unmounts; focus is
 * explicitly moved to the main content region (mirroring DisclaimerGate.tsx's own
 * required -> acknowledged transition) so a keyboard/screen-reader user doesn't
 * silently lose their place in the app.
 */
export function RecoverySetup(): JSX.Element | null {
  const { status, code, proceedToConfirm, confirm } = useRecoveryState()
  const prevStatus = useRef(status)

  useEffect(() => {
    if (prevStatus.current === 'confirm' && status === 'done') {
      document.querySelector<HTMLElement>('[data-testid="main-content"]')?.focus()
    }
    prevStatus.current = status
  }, [status])

  if (status === 'display' && code !== null) {
    return <RecoveryCodeDisplay code={code} onSaved={proceedToConfirm} />
  }

  if (status === 'confirm') {
    return <RecoveryCodeEntry onSubmit={confirm} />
  }

  // 'loading' and 'done': nothing to show — keep the app content unobstructed.
  return null
}
