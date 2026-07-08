/**
 * Impure, main-process error log writer (TASK-005). Synchronous file IO so a record
 * survives even a crash immediately afterwards. All privacy/whitelisting is delegated
 * to the pure {@link toLogRecord} serializer — this class only does IO + rotation.
 *
 * Deliberately a plaintext, NON-sensitive store, separate from the encrypted audit DB:
 * it must be readable for offline debugging and is constructed BEFORE the encryption
 * core so that a bootstrap failure itself can be logged.
 *
 * RATE LIMIT (TASK-005 perf/DoS guard): log() stays synchronous — for the main-process
 * uncaughtException path a record must survive even a crash immediately afterwards, and
 * the higher-volume sources (unhandledRejection, renderer-forwarded IPC events) share the
 * same method for simplicity. To stop a crash loop or a buggy renderer that throws in a
 * tight loop from serializing hundreds of synchronous mkdir/stat/rename/append syscalls
 * back-to-back on the Electron main-process event loop, log() drops records beyond
 * {@link ErrorLoggerDeps.maxLogsPerWindow} within {@link ErrorLoggerDeps.rateLimitWindowMs}
 * — a burst is capped instead of turning into a sustained main-thread stall.
 */

import { appendFileSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  serializeRecord,
  toLogRecord,
  type ProcessSource,
} from '../../shared/errorLog/record'

export const LOG_FILE_NAME = 'error.log'
/** 1 MiB per file. */
export const MAX_LOG_FILE_BYTES = 1024 * 1024
/** Keep error.log plus error.log.1 .. error.log.5 (~6 MiB total). */
export const MAX_ROTATED_FILES = 5
/** Default burst cap: at most this many records are written per rate-limit window. */
export const DEFAULT_MAX_LOGS_PER_WINDOW = 20
/** Default rate-limit window size. */
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 1000

export interface ErrorLoggerContext {
  readonly appVersion: string
  readonly osVersion: string
  readonly hardwareTier: string
}

export interface ErrorLoggerDeps {
  /** Directory that holds error.log and its rotated siblings (e.g. userData/logs). */
  readonly logDir: string
  /** Trusted, non-spoofable context stamped on every record. */
  readonly context: ErrorLoggerContext
  readonly now?: () => Date
  readonly maxFileBytes?: number
  readonly maxRotatedFiles?: number
  /** Max records written within one rate-limit window before excess ones are dropped. */
  readonly maxLogsPerWindow?: number
  /** Size of the sliding rate-limit window, in milliseconds. */
  readonly rateLimitWindowMs?: number
}

export class ErrorLogger {
  private readonly maxFileBytes: number
  private readonly maxRotatedFiles: number
  private readonly maxLogsPerWindow: number
  private readonly rateLimitWindowMs: number
  /** Timestamps (ms) of records written within the current sliding window. */
  private recentLogTimestampsMs: number[] = []

  constructor(private readonly deps: ErrorLoggerDeps) {
    this.maxFileBytes = deps.maxFileBytes ?? MAX_LOG_FILE_BYTES
    this.maxRotatedFiles = deps.maxRotatedFiles ?? MAX_ROTATED_FILES
    this.maxLogsPerWindow = deps.maxLogsPerWindow ?? DEFAULT_MAX_LOGS_PER_WINDOW
    this.rateLimitWindowMs = deps.rateLimitWindowMs ?? DEFAULT_RATE_LIMIT_WINDOW_MS
  }

  /**
   * Whitelist, serialize and append one record. Never throws into the caller. Silently
   * drops the record (no IO at all) once {@link ErrorLoggerDeps.maxLogsPerWindow} has
   * been exceeded within the current window — see the class-level rate-limit doc.
   */
  log(event: unknown, source: ProcessSource): void {
    try {
      const nowDate = this.deps.now?.() ?? new Date()
      if (!this.allowLog(nowDate.getTime())) return

      const record = toLogRecord(event, {
        source,
        appVersion: this.deps.context.appVersion,
        osVersion: this.deps.context.osVersion,
        hardwareTier: this.deps.context.hardwareTier,
        timestamp: nowDate.toISOString(),
      })
      mkdirSync(this.deps.logDir, { recursive: true })
      this.rotateIfNeeded()
      appendFileSync(this.filePath(0), serializeRecord(record), 'utf8')
    } catch {
      // Logging must never crash the app or re-enter the global handlers.
    }
  }

  /** Sliding-window burst gate: true if this call may proceed to do IO. */
  private allowLog(nowMs: number): boolean {
    const cutoff = nowMs - this.rateLimitWindowMs
    this.recentLogTimestampsMs = this.recentLogTimestampsMs.filter((t) => t > cutoff)
    if (this.recentLogTimestampsMs.length >= this.maxLogsPerWindow) return false
    this.recentLogTimestampsMs.push(nowMs)
    return true
  }

  /** Absolute paths of every log file that currently exists (live + rotated), newest first. */
  existingLogFiles(): string[] {
    const files: string[] = []
    for (let i = 0; i <= this.maxRotatedFiles; i += 1) {
      const p = this.filePath(i)
      if (existsSync(p)) files.push(p)
    }
    return files
  }

  /** `error.log` for index 0, `error.log.<n>` otherwise. */
  private filePath(index: number): string {
    return join(this.deps.logDir, index === 0 ? LOG_FILE_NAME : `${LOG_FILE_NAME}.${index}`)
  }

  /** When the live file has reached the cap, shift error.log(.n) -> error.log.(n+1). */
  private rotateIfNeeded(): void {
    const live = this.filePath(0)
    if (!existsSync(live) || statSync(live).size < this.maxFileBytes) return

    // Drop the oldest, then cascade each rotated file down by one.
    const oldest = this.filePath(this.maxRotatedFiles)
    if (existsSync(oldest)) rmSync(oldest, { force: true })
    for (let i = this.maxRotatedFiles - 1; i >= 0; i -= 1) {
      const from = this.filePath(i)
      if (existsSync(from)) renameSync(from, this.filePath(i + 1))
    }
  }
}
