/**
 * Impure, main-process error log writer (TASK-005). Synchronous file IO so a record
 * survives even a crash immediately afterwards. All privacy/whitelisting is delegated
 * to the pure {@link toLogRecord} serializer — this class only does IO + rotation.
 *
 * Deliberately a plaintext, NON-sensitive store, separate from the encrypted audit DB:
 * it must be readable for offline debugging and is constructed BEFORE the encryption
 * core so that a bootstrap failure itself can be logged.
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
}

export class ErrorLogger {
  private readonly maxFileBytes: number
  private readonly maxRotatedFiles: number

  constructor(private readonly deps: ErrorLoggerDeps) {
    this.maxFileBytes = deps.maxFileBytes ?? MAX_LOG_FILE_BYTES
    this.maxRotatedFiles = deps.maxRotatedFiles ?? MAX_ROTATED_FILES
  }

  /** Whitelist, serialize and append one record. Never throws into the caller. */
  log(event: unknown, source: ProcessSource): void {
    try {
      const record = toLogRecord(event, {
        source,
        appVersion: this.deps.context.appVersion,
        osVersion: this.deps.context.osVersion,
        hardwareTier: this.deps.context.hardwareTier,
        timestamp: (this.deps.now?.() ?? new Date()).toISOString(),
      })
      mkdirSync(this.deps.logDir, { recursive: true })
      this.rotateIfNeeded()
      appendFileSync(this.filePath(0), serializeRecord(record), 'utf8')
    } catch {
      // Logging must never crash the app or re-enter the global handlers.
    }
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
