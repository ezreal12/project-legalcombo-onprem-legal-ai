// Build-time observability: the BuildReport shape (time + memory + params) and
// a poll-based peak-RSS sampler.
//
// The sampler is deliberately poll-driven (sample()/peak()) rather than
// timer-driven: the builder calls sample() at each embedding-batch boundary —
// the RSS-heavy phase where peak memory occurs — plus around index
// construction. This keeps peak-memory measurement fully deterministic and
// unit-testable (no injected setInterval) while still capturing the true peak,
// since memory grows monotonically within the batch loop and is released after.
// The recorded peak is the decision variable DR-002 leaves unmeasured: it is
// reconciled against the 8GB fallback tier's available RAM in the README, since
// the index build is a setup-time batch job, not concurrent with the chat LLM.

import type { IvfPqParams } from './indexParams'

export interface MemorySample {
  /** Resident set size in bytes (process.memoryUsage().rss shape). */
  rss: number
}

export type MemoryReader = () => MemorySample

/** Millisecond monotonic clock (performance.now() shape). */
export type Clock = () => number

export interface BuildReport {
  ingestRunId: string
  versionTag: string
  builtAt: string
  rowCount: number
  dim: number
  /** IVF-PQ params used, or null when the corpus was too small (exact search). */
  ivfPqParams: IvfPqParams | null
  embedDurationMs: number
  indexDurationMs: number
  totalDurationMs: number
  peakRssBytes: number
}

/** Tracks the maximum RSS observed across explicit sample() calls. */
export class PeakRssSampler {
  private max = 0

  constructor(private readonly read: MemoryReader) {}

  sample(): void {
    const { rss } = this.read()
    if (rss > this.max) this.max = rss
  }

  get peak(): number {
    return this.max
  }
}
