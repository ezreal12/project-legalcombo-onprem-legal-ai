import { useCallback, useEffect, useState } from 'react'

export type GateStatus = 'loading' | 'required' | 'acknowledged'

export interface DisclaimerStateHook {
  readonly status: GateStatus
  readonly acknowledge: () => Promise<void>
}

/**
 * Bridges the renderer to the main-process disclaimer store over IPC. Loads the persisted
 * state on mount (`loading` until resolved), then exposes `required` / `acknowledged` and an
 * `acknowledge()` action that persists and flips the gate.
 */
export function useDisclaimerState(): DisclaimerStateHook {
  const [status, setStatus] = useState<GateStatus>('loading')

  useEffect(() => {
    let active = true
    void window.appShell.disclaimer.get().then((state) => {
      if (active) setStatus(state.acknowledged ? 'acknowledged' : 'required')
    })
    return () => {
      active = false
    }
  }, [])

  const acknowledge = useCallback(async () => {
    const state = await window.appShell.disclaimer.acknowledge()
    if (state.acknowledged) setStatus('acknowledged')
  }, [])

  return { status, acknowledge }
}
