import type { Database as DatabaseType } from 'better-sqlite3'
import type { CheckpointSigner } from '../crypto/checkpointKeyStore'
import { createCheckpoint, type CheckpointRecord } from './checkpointWriter'

export interface CheckpointSchedulerOptions {
  getDb: () => DatabaseType
  signer: CheckpointSigner
  /** How often to attempt a checkpoint, in milliseconds. */
  intervalMs: number
  /** Injection seam for tests; defaults to the real `createCheckpoint`. */
  createCheckpointFn?: (opts: { getDb: () => DatabaseType; signer: CheckpointSigner }) => CheckpointRecord | null
  /** Called with any error thrown by a scheduled/manual checkpoint attempt, instead of throwing. */
  onError?: (error: unknown) => void
}

export interface CheckpointScheduler {
  /** Attempt a checkpoint immediately, without waiting for the next interval tick. */
  createNow(): void
  /** Stop the periodic timer. Safe to call more than once. */
  stop(): void
}

/**
 * Periodically sign+persist an audit-log checkpoint (TASK-018 / DR-005).
 * Uses the ambient global `setInterval`/`clearInterval` directly (no
 * injected-timer-fn indirection needed: `vi.useFakeTimers()` already replaces
 * these globals for tests, matching the `registerRecoveryIpc` confirmation-window
 * timer convention).
 */
export function startCheckpointScheduler(options: CheckpointSchedulerOptions): CheckpointScheduler {
  const createCheckpointFn = options.createCheckpointFn ?? createCheckpoint

  function attempt(): void {
    try {
      createCheckpointFn({ getDb: options.getDb, signer: options.signer })
    } catch (error) {
      options.onError?.(error)
    }
  }

  const timer = setInterval(attempt, options.intervalMs)
  timer.unref?.()

  return {
    createNow: attempt,
    stop: () => clearInterval(timer),
  }
}
