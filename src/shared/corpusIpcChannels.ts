/**
 * IPC channel names + payload types for the install-step corpus download feature.
 *
 * This is the app's first push (streaming) channel: `corpus:progress` flows main→renderer
 * via `webContents.send`, unlike every other channel which is request/response `invoke`.
 * Kept in `shared` (Electron-free) so both the preload bridge and the renderer hook import
 * the same constants and types.
 */

import type { CorpusProgress } from './corpus/progress'

export type { CorpusProgress }

/** invoke → current state, for the renderer to hydrate on mount. */
export const CORPUS_GET_STATE_CHANNEL = 'corpus:getState'
/** invoke → begin a run (idempotent while one is already in flight). */
export const CORPUS_START_CHANNEL = 'corpus:start'
/** invoke → retry after a failure (resume kicks in automatically from on-disk bytes). */
export const CORPUS_RETRY_CHANNEL = 'corpus:retry'
/** push (main→renderer) → a stream of {@link CorpusProgress} events. */
export const CORPUS_PROGRESS_CHANNEL = 'corpus:progress'

/** Coarse lifecycle phase, independent of the fine-grained progress stream. */
export type CorpusPhase = 'idle' | 'running' | 'complete' | 'error'

export interface CorpusState {
  readonly phase: CorpusPhase
  /** ISO timestamp of the last successful build, or null if never completed. */
  readonly lastUpdatedAt: string | null
}

/** Acknowledgement returned by start/retry (the real work streams over the push channel). */
export interface CorpusStartAck {
  readonly started: boolean
}
