// IPC surface for the research Q&A feature (TASK-016), mirroring corpusIpc: an
// `invoke` ack for ask/abort plus a main→renderer push stream for the whole
// lifecycle. The heavy pipeline (search + LLM + verification) runs behind the
// injected `ask` seam so this layer — the single-flight guard and the push
// relay — is unit-testable without LanceDB / a GGUF / a real utility process.
//
// Renderer-isolation invariant: the renderer only invokes ask/abort and consumes
// the push events; it never reaches the LLM/RAG stack directly.

import {
  RESEARCH_ASK_CHANNEL,
  RESEARCH_ABORT_CHANNEL,
  type ResearchAbortAck,
  type ResearchAskAck,
} from '../../shared/researchIpcChannels'
import type { ResearchProgress, ResearchResult } from '../../shared/rag/research'

export {
  RESEARCH_ASK_CHANNEL,
  RESEARCH_ABORT_CHANNEL,
}

/** The single ipcMain method this module needs, injected for Node-side unit testing. */
export interface IpcHandleRegistrar {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

export interface ResearchIpcDeps {
  /**
   * Run the research pipeline. `onProgress` forwards each event; the promise
   * resolves once the run has emitted its terminal answer/coverage-gap event.
   */
  ask: (
    query: string,
    requestId: string,
    onProgress: (progress: ResearchProgress) => void,
  ) => Promise<ResearchResult>
  /** Abort the in-flight generation for the given requestId. */
  abort: (requestId: string) => void
  /** Push a progress event to the renderer(s) over `research:progress`. */
  broadcast: (progress: ResearchProgress) => void
}

/**
 * Register the research IPC handlers. Enforces single-flight generation (the LLM
 * is a single CPU-bound sidecar — one question at a time) and always drives the
 * run to a terminal state: if the pipeline throws before emitting its own error
 * event, an error progress event is synthesized so the UI never hangs. Call once
 * inside `app.whenReady()`.
 */
export function registerResearchIpc(ipc: IpcHandleRegistrar, deps: ResearchIpcDeps): void {
  let current: string | null = null

  const ask = (query: string, requestId: string): ResearchAskAck => {
    // Single-flight guard: reject a new question while one is generating rather
    // than interleaving two runs on the shared LLM sidecar.
    if (current !== null) return { accepted: false }
    current = requestId

    const free = (): void => {
      if (current === requestId) current = null
    }

    void deps
      .ask(query, requestId, deps.broadcast)
      .catch((err: unknown) => {
        deps.broadcast({ requestId, phase: 'error', message: toMessage(err) })
      })
      .finally(free)

    return { accepted: true }
  }

  const abort = (requestId: string): ResearchAbortAck => {
    deps.abort(requestId)
    // Free the slot immediately so the user can ask again without waiting for the
    // aborted generation's promise to settle.
    if (current === requestId) current = null
    return { aborted: true }
  }

  ipc.handle(RESEARCH_ASK_CHANNEL, (_event, query, requestId) =>
    ask(query as string, requestId as string),
  )
  ipc.handle(RESEARCH_ABORT_CHANNEL, (_event, requestId) => abort(requestId as string))
}

function toMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
