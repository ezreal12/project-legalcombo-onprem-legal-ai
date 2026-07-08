/**
 * Pure, Electron-free progress model for the install-step corpus download/index run.
 *
 * The orchestrator emits a stream of these to the main process, which relays them to
 * the renderer over the `corpus:progress` push channel. Kept free of `fs`/Electron so
 * both the percent/ETA math and the discriminated union are unit-testable under Vitest.
 */

/** A single progress event in the corpus install lifecycle. */
export type CorpusProgress =
  | {
      readonly phase: 'caselaw-download'
      readonly receivedBytes: number
      /** Total expected bytes, or null while the server has not declared a length. */
      readonly totalBytes: number | null
      readonly percent: number
      /** Estimated seconds remaining, or null before throughput can be measured. */
      readonly etaSeconds: number | null
    }
  | {
      readonly phase: 'statutes-index'
      readonly codesDone: number
      readonly codesTotal: number
      readonly chunksEmbedded: number
      readonly percent: number
    }
  | { readonly phase: 'reconcile' }
  | { readonly phase: 'complete'; readonly lastUpdatedAt: string }
  | { readonly phase: 'error'; readonly message: string; readonly retriable: boolean }

/**
 * Rounded 0-100 percentage of `received` over `total`. An unknown (null) or
 * non-positive total yields 0 (nothing to show a proportion of yet); an over-read
 * on resume is clamped to 100 so the bar never exceeds full.
 */
export function computePercent(received: number, total: number | null): number {
  if (total === null || total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((received / total) * 100)))
}

/**
 * Estimate remaining seconds from throughput observed so far (received bytes over
 * elapsed ms). Returns null when the total is unknown or no measurable progress has
 * been made yet (division would be meaningless); returns 0 once complete.
 */
export function estimateEta(
  receivedBytes: number,
  totalBytes: number | null,
  elapsedMs: number,
): number | null {
  if (totalBytes === null || totalBytes <= 0) return null
  if (receivedBytes <= 0 || elapsedMs <= 0) return null

  const remaining = totalBytes - receivedBytes
  if (remaining <= 0) return 0

  const bytesPerMs = receivedBytes / elapsedMs
  return Math.round(remaining / bytesPerMs / 1000)
}
