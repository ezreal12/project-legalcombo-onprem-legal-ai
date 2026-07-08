/**
 * IPC channel names + payload types for the TASK-016 research Q&A feature.
 *
 * Like `corpusIpcChannels`, this feature uses a push (streaming) channel:
 * `research:progress` flows main→renderer via `webContents.send`, carrying the
 * whole lifecycle (searching → scope → generating → streaming → answer|coverage-gap
 * |error). `research:ask` / `research:abort` are request/response `invoke`
 * acknowledgements — the real work streams over the push channel.
 *
 * Kept in `shared` (Electron-free) so both the preload bridge and the renderer
 * hook import the same constants and types.
 */

import type { ResearchProgress } from './rag/research'

export type { ResearchProgress }

/** invoke → begin a research run. `requestId` is renderer-generated and echoed on every event. */
export const RESEARCH_ASK_CHANNEL = 'research:ask'
/** invoke → abort the in-flight run with the given `requestId`. */
export const RESEARCH_ABORT_CHANNEL = 'research:abort'
/** push (main→renderer) → a stream of {@link ResearchProgress} events. */
export const RESEARCH_PROGRESS_CHANNEL = 'research:progress'

/** Acknowledgement returned by `research:ask` (the real work streams over the push channel). */
export interface ResearchAskAck {
  /** False when a run is already in flight (single-flight: one generation at a time). */
  readonly accepted: boolean
}

/** Acknowledgement returned by `research:abort`. */
export interface ResearchAbortAck {
  readonly aborted: boolean
}
