import {
  type CorpusProgress,
  computePercent,
  estimateEta,
} from '../../shared/corpus/progress'

/**
 * Process-agnostic orchestration for the install-step corpus download + index build.
 *
 * Every side effect is injected (the two pipeline steps, the progress sink, the freshness
 * recorder, and both clocks), so this runs unmodified either on the main thread inside a
 * unit test with fakes, or inside the corpus utilityProcess wired to the real pipeline. It
 * owns ONLY sequencing, percent/ETA math, terminal-state semantics, and error mapping —
 * the heavy CPU work (download, embed, index, reconcile) lives behind the injected steps.
 */

/** Byte progress reported by the caselaw download step (cumulative, resume-aware). */
export interface CorpusDownloadProgress {
  receivedBytes: number
  totalBytes: number | null
}

/** Coarse progress reported by the index-build step. */
export interface CorpusIndexProgress {
  codesDone: number
  codesTotal: number
  chunksEmbedded: number
}

/** Sink the index-build step uses to report its two sub-phases. */
export interface IndexReporter {
  /** Report statute-ingest / embed progress. */
  index(progress: CorpusIndexProgress): void
  /** Signal that the pre-swap integrity reconcile gate is running. */
  reconcile(): void
}

/** The two heavy pipeline steps, injected so the orchestrator stays pure. */
export interface CorpusInstallSteps {
  /** Download the multi-GB caselaw bulk corpus. Resumable; reports cumulative byte progress. */
  downloadCaselaw(onProgress: (progress: CorpusDownloadProgress) => void): Promise<void>
  /** Ingest statutes, embed all chunks, build the hybrid index, and run the reconcile gate. */
  buildIndex(reporter: IndexReporter): Promise<void>
}

export interface CorpusInstallDeps {
  steps: CorpusInstallSteps
  /** Emit a progress event to the transport (relayed to the renderer). */
  emit: (progress: CorpusProgress) => void
  /** Persist the freshness timestamp. Called ONLY on successful completion. */
  recordFreshness: (lastUpdatedAt: string) => void
  /** Monotonic ms clock, for ETA throughput. */
  clock: () => number
  /** Wall clock, for the completion timestamp. */
  now: () => Date
}

/**
 * Run the corpus install to completion. Never rejects: because a start is dispatched
 * detached (fire-and-forget) and its terminal state is delivered as an emitted `complete`
 * or `error` event, any thrown failure is caught and surfaced as a retriable `error`
 * event instead of an unhandled promise rejection. Install failures are always retriable —
 * the download resumes from on-disk bytes, statute re-ingest is idempotent, and a failed
 * reconcile leaves the previous corpus live — so the UI can always offer "retry".
 */
/**
 * Minimum wall-clock gap between emitted `caselaw-download` events. The raw byte stream
 * fires its onProgress callback once per socket chunk (tens to hundreds of thousands of
 * times for a multi-GB file); without a gate every one of those would become its own
 * utility→main→renderer IPC hop and React re-render. 200ms caps that to a few dozen
 * events per file while still reading as smooth, continuous progress to a user.
 */
const DOWNLOAD_PROGRESS_THROTTLE_MS = 200

export async function runCorpusInstall(deps: CorpusInstallDeps): Promise<void> {
  const startedAt = deps.clock()

  try {
    let lastEmitAt: number | null = null
    await deps.steps.downloadCaselaw(({ receivedBytes, totalBytes }) => {
      const now = deps.clock()
      const isFinal = totalBytes !== null && receivedBytes >= totalBytes
      // Always emit the first sample (so the UI has something to show immediately) and
      // the final one (so completion is never dropped by the throttle window).
      if (lastEmitAt !== null && now - lastEmitAt < DOWNLOAD_PROGRESS_THROTTLE_MS && !isFinal) {
        return
      }
      lastEmitAt = now
      deps.emit({
        phase: 'caselaw-download',
        receivedBytes,
        totalBytes,
        percent: computePercent(receivedBytes, totalBytes),
        etaSeconds: estimateEta(receivedBytes, totalBytes, now - startedAt),
      })
    })

    await deps.steps.buildIndex({
      index: ({ codesDone, codesTotal, chunksEmbedded }) => {
        deps.emit({
          phase: 'statutes-index',
          codesDone,
          codesTotal,
          chunksEmbedded,
          percent: computePercent(codesDone, codesTotal),
        })
      },
      reconcile: () => deps.emit({ phase: 'reconcile' }),
    })

    const lastUpdatedAt = deps.now().toISOString()
    deps.recordFreshness(lastUpdatedAt)
    deps.emit({ phase: 'complete', lastUpdatedAt })
  } catch (err) {
    deps.emit({ phase: 'error', message: errorMessage(err), retriable: true })
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
