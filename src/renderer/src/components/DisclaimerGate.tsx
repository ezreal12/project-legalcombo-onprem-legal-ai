import { useEffect, useRef, type JSX, type ReactNode } from 'react'
import { useDisclaimerState } from '../hooks/useDisclaimerState'
import { DisclaimerModal } from './DisclaimerModal'

export interface DisclaimerGateProps {
  readonly children: ReactNode
}

/**
 * Composition-root gate for the first-run disclaimer. No router is involved: while the gate is
 * `required` it renders ONLY the modal and does not mount `children`, so no downstream screen can
 * be reached before acknowledgement. Once `acknowledged` it renders `children` and moves keyboard
 * focus into the revealed content region (focus returns from the closed dialog to the app content).
 */
export function DisclaimerGate({ children }: DisclaimerGateProps): JSX.Element {
  const { status, acknowledge } = useDisclaimerState()
  const contentRef = useRef<HTMLDivElement>(null)
  const prevStatus = useRef(status)

  useEffect(() => {
    if (prevStatus.current === 'required' && status === 'acknowledged') {
      const main = contentRef.current?.querySelector<HTMLElement>('[data-testid="main-content"]')
      ;(main ?? contentRef.current)?.focus()
    }
    prevStatus.current = status
  }, [status])

  if (status === 'loading') {
    return <div data-testid="disclaimer-loading" aria-busy="true" />
  }

  if (status === 'required') {
    return <DisclaimerModal onAcknowledge={() => void acknowledge()} />
  }

  return <div ref={contentRef}>{children}</div>
}
