import { useCallback, useEffect, useState } from 'react'
import type { ModelVerificationResult } from '../../../shared/llm/bundledModelVerification'

export interface ModelVerificationHook {
  /** True while a verification round-trip is in flight. */
  readonly verifying: boolean
  /** The latest result, or null before the first one resolves. */
  readonly result: ModelVerificationResult | null
  /** Re-run verification (used by the step's Retry control after a missing-file failure). */
  readonly retry: () => void
}

/**
 * Bridges the renderer to the main-process bundled-model verification over IPC (mirrors
 * {@link useHardwareDetection}). Runs once on mount and again on `retry`. All filesystem
 * inspection happens in the main process; the renderer only imports the pure shared types
 * and calls the preload bridge, preserving the renderer-isolation invariant.
 */
export function useModelVerification(): ModelVerificationHook {
  const [result, setResult] = useState<ModelVerificationResult | null>(null)
  const [verifying, setVerifying] = useState(true)

  const run = useCallback(() => {
    let active = true
    setVerifying(true)
    void window.appShell.install.verifyModel().then((r) => {
      if (!active) return
      setResult(r)
      setVerifying(false)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => run(), [run])

  const retry = useCallback(() => {
    run()
  }, [run])

  return { verifying, result, retry }
}
