import { useCallback, useEffect, useState } from 'react'
import type { CorpusPhase, CorpusProgress } from '../../../shared/corpusIpcChannels'

export interface CorpusDownloadHook {
  readonly phase: CorpusPhase
  /** ISO timestamp of the last successful build, or null if never completed. */
  readonly lastUpdatedAt: string | null
  /** The most recent fine-grained progress event, or null before the first one. */
  readonly progress: CorpusProgress | null
  /** Begin the corpus download + index build. */
  readonly start: () => void
  /** Retry after a failure (resume continues from on-disk bytes). */
  readonly retry: () => void
}

/**
 * Bridges the renderer to the main-process corpus install feature. Hydrates from
 * `getState` on mount, then subscribes to the `corpus:progress` push stream — the first
 * push IPC in the app — updating both the coarse phase and the fine-grained progress. All
 * pipeline work runs in main/utility; the renderer only imports the pure shared types and
 * calls the preload bridge, preserving the renderer-isolation invariant.
 *
 * The subscription is torn down on unmount via the unsubscribe returned by `onProgress`,
 * so repeated mounts (e.g. wizard step revisits) never leak ipcRenderer listeners.
 */
export function useCorpusDownload(): CorpusDownloadHook {
  const [phase, setPhase] = useState<CorpusPhase>('idle')
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null)
  const [progress, setProgress] = useState<CorpusProgress | null>(null)

  useEffect(() => {
    let active = true
    void window.appShell.corpus.getState().then((state) => {
      if (!active) return
      setPhase(state.phase)
      setLastUpdatedAt(state.lastUpdatedAt)
    })

    const unsubscribe = window.appShell.corpus.onProgress((event) => {
      setProgress(event)
      if (event.phase === 'complete') {
        setPhase('complete')
        setLastUpdatedAt(event.lastUpdatedAt)
      } else if (event.phase === 'error') {
        setPhase('error')
      } else {
        setPhase('running')
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const start = useCallback(() => {
    setPhase('running')
    setProgress(null)
    void window.appShell.corpus.start()
  }, [])

  const retry = useCallback(() => {
    setPhase('running')
    setProgress(null)
    void window.appShell.corpus.retry()
  }, [])

  return { phase, lastUpdatedAt, progress, start, retry }
}
