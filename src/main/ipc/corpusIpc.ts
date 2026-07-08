import {
  CORPUS_GET_STATE_CHANNEL,
  CORPUS_START_CHANNEL,
  CORPUS_RETRY_CHANNEL,
  type CorpusPhase,
  type CorpusProgress,
  type CorpusState,
  type CorpusStartAck,
} from '../../shared/corpusIpcChannels'
import type { CorpusFreshnessState } from '../../shared/corpus/freshnessConfig'

export {
  CORPUS_GET_STATE_CHANNEL,
  CORPUS_START_CHANNEL,
  CORPUS_RETRY_CHANNEL,
}

/** The single ipcMain method this module needs, injected for Node-side unit testing. */
export interface IpcHandleRegistrar {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

export interface CorpusIpcDeps {
  /** Read the persisted freshness marker (drives `lastUpdatedAt` + the "complete" phase). */
  readFreshness: () => CorpusFreshnessState
  /** Push a progress event to the renderer(s) over the `corpus:progress` channel. */
  broadcast: (progress: CorpusProgress) => void
  /**
   * Launch a corpus install run. `emit` forwards each progress event; the run resolves
   * once it has emitted its terminal `complete`/`error` event. Injected so the IPC layer
   * (state machine + guard) is unit-testable without spawning the real utilityProcess.
   */
  run: (emit: (progress: CorpusProgress) => void) => Promise<void>
}

/**
 * Register the corpus install IPC handlers. Owns the coarse lifecycle state machine
 * (idle → running → complete|error) and an idempotency guard so overlapping start/retry
 * invocations never launch two concurrent runs (which would double-download and race the
 * pointer swap). start/retry are fire-and-forget: they return an ack immediately while the
 * run streams progress over the push channel. Call once inside `app.whenReady()`.
 */
export function registerCorpusIpc(ipc: IpcHandleRegistrar, deps: CorpusIpcDeps): void {
  let running = false
  let errored = false

  const getState = (): CorpusState => {
    const { lastUpdatedAt } = deps.readFreshness()
    let phase: CorpusPhase
    if (running) phase = 'running'
    else if (errored) phase = 'error'
    else if (lastUpdatedAt !== null) phase = 'complete'
    else phase = 'idle'
    return { phase, lastUpdatedAt }
  }

  const launch = (): CorpusStartAck => {
    // Idempotency guard: `running` is set synchronously before the first await inside
    // `deps.run`, so a second start that arrives before the run finishes is a no-op.
    if (running) return { started: false }
    running = true
    errored = false

    const emit = (progress: CorpusProgress): void => {
      if (progress.phase === 'complete') running = false
      if (progress.phase === 'error') {
        running = false
        errored = true
      }
      deps.broadcast(progress)
    }

    // Detached: the run streams its own terminal state via `emit`; the ack returns now.
    // If `run` resolves without ever having delivered a terminal complete/error event
    // (e.g. the utility process crashed/OOMed before posting any message), `running`
    // would otherwise stay true forever — freezing the UI and permanently blocking both
    // start and retry (see launch()'s idempotency guard above). Detect that and
    // synthesize a retriable error so the state machine always reaches a terminal state.
    void deps.run(emit).then(() => {
      if (running) {
        emit({
          phase: 'error',
          message: 'corpus install process exited unexpectedly',
          retriable: true,
        })
      }
    })
    return { started: true }
  }

  ipc.handle(CORPUS_GET_STATE_CHANNEL, () => getState())
  ipc.handle(CORPUS_START_CHANNEL, () => launch())
  ipc.handle(CORPUS_RETRY_CHANNEL, () => launch())
}
