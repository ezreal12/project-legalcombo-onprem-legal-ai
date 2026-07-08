import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import {
  INITIAL_RESEARCH_VIEW_STATE,
  researchReducer,
  type ResearchViewState,
} from '../../../shared/rag/researchState'

export interface ResearchHook {
  readonly state: ResearchViewState
  /** ISO timestamp of the installed corpus, for the staleness warning. */
  readonly lastUpdatedAt: string | null
  /** Ask a question — starts the main-process research pipeline. */
  readonly ask: (question: string) => void
  /** Abort the in-flight generation. */
  readonly abort: () => void
}

/** Renderer-safe unique id for correlating a research run with its push events. */
function newRequestId(): string {
  const uuid = globalThis.crypto?.randomUUID?.()
  return uuid ?? `r-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/**
 * Bridges the renderer to the main-process research feature. Hydrates the corpus
 * freshness timestamp on mount, subscribes to the `research:progress` push stream,
 * and drives the pure {@link researchReducer}. The whole LLM/RAG pipeline runs in
 * main — this hook only calls `research.ask`/`research.abort` and consumes events,
 * preserving the renderer-isolation invariant. The subscription is torn down on
 * unmount so repeated mounts never leak ipcRenderer listeners.
 */
export function useResearch(): ResearchHook {
  const [state, dispatch] = useReducer(researchReducer, INITIAL_RESEARCH_VIEW_STATE)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null)
  const requestIdRef = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    void window.appShell.corpus.getState().then((corpus) => {
      if (active) setLastUpdatedAt(corpus.lastUpdatedAt)
    })

    const unsubscribe = window.appShell.research.onProgress((progress) => {
      dispatch({ type: 'progress', progress })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const ask = useCallback((question: string) => {
    const requestId = newRequestId()
    requestIdRef.current = requestId
    dispatch({ type: 'ask', requestId })
    void window.appShell.research.ask(question, requestId)
  }, [])

  const abort = useCallback(() => {
    const requestId = requestIdRef.current
    if (requestId) window.appShell.research.abort(requestId)
  }, [])

  return { state, lastUpdatedAt, ask, abort }
}
