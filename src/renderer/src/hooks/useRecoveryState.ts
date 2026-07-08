import { useCallback, useEffect, useState } from 'react'

/**
 * First-run recovery-code setup state machine:
 *   loading → display (show the one-time code) → confirm (re-enter it) → done.
 * If a recovery code was already issued on a prior run, it jumps straight to
 * `done` — the code is one-time and is never re-shown.
 */
export type RecoveryStatus = 'loading' | 'display' | 'confirm' | 'done'

export interface RecoveryStateHook {
  readonly status: RecoveryStatus
  /** The one-time recovery code, present only during `display` / `confirm`. */
  readonly code: string | null
  /** Advance from the display screen to the confirmation step. */
  readonly proceedToConfirm: () => void
  /** Verify a re-entered code; resolves to an error message, or null on success. */
  readonly confirm: (entered: string) => Promise<string | null>
}

export function useRecoveryState(): RecoveryStateHook {
  const [status, setStatus] = useState<RecoveryStatus>('loading')
  const [code, setCode] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      const { issued } = await window.appShell.recovery.status()
      if (!active) return
      if (issued) {
        setStatus('done')
        return
      }
      const { code: issuedCode } = await window.appShell.recovery.issue()
      if (!active) return
      setCode(issuedCode)
      setStatus('display')
    })()
    return () => {
      active = false
    }
  }, [])

  const proceedToConfirm = useCallback(() => setStatus('confirm'), [])

  const confirm = useCallback(async (entered: string): Promise<string | null> => {
    const result = await window.appShell.recovery.submit(entered)
    if (result.ok) {
      setStatus('done')
      return null
    }
    return result.error ?? 'Incorrect recovery code'
  }, [])

  return { status, code, proceedToConfirm, confirm }
}
