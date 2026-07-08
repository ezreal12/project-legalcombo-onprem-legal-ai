import { useEffect, useState } from 'react'
import type { InstallHardwareReport } from '../../../shared/llm/installHardware'

export interface HardwareDetectionHook {
  readonly status: 'detecting' | 'ready'
  readonly report: InstallHardwareReport | null
}

/**
 * Bridges the renderer to the main-process hardware probes over IPC. Runs once on mount
 * (`detecting` until resolved), then exposes the plain-data `report`. All decision logic
 * (tier/bucket/build target) lives in the main process — the renderer only imports the
 * pure `installHardware` types and calls the preload bridge, never main/utility LLM code,
 * preserving the renderer-isolation invariant.
 */
export function useHardwareDetection(): HardwareDetectionHook {
  const [report, setReport] = useState<InstallHardwareReport | null>(null)

  useEffect(() => {
    let active = true
    void window.appShell.install.detectHardware().then((result) => {
      if (active) setReport(result)
    })
    return () => {
      active = false
    }
  }, [])

  return { status: report ? 'ready' : 'detecting', report }
}
