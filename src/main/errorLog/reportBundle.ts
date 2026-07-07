/**
 * Builds the "문제 신고하기" (Report a problem) support bundle: a local .zip of the
 * recent error logs plus a small metadata.json, written under userData/reports.
 *
 * PRIVACY / OFFLINE GUARANTEE (TASK-005, DR-009): this module performs NO outbound
 * transmission whatsoever. It imports only fflate + node:fs/path and never references
 * any web-transport primitive. Two tests enforce this — a static source scan and a
 * behavioral spy asserting zero outbound calls during bundling. The user (or an admin)
 * manually emails the produced file; the app never sends it anywhere itself.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { zipSync } from 'fflate'

export interface ReportBundleDeps {
  /** Directory the zip is written to (e.g. userData/reports). Created if missing. */
  readonly reportsDir: string
  /** Absolute paths of the log files to include (from ErrorLogger.existingLogFiles()). */
  readonly logFiles: readonly string[]
  /** Non-sensitive metadata recorded alongside the logs (versions, tier, …). */
  readonly metadata: Record<string, string>
  readonly now?: () => Date
}

export interface ReportBundleResult {
  readonly zipPath: string
  readonly fileCount: number
}

/** Filesystem-safe timestamp: 2026-07-08T09-08-07-000Z (no ':' or '.' — valid on Windows). */
function fileTimestamp(date: Date): string {
  return date.toISOString().replace(/[:.]/g, '-')
}

export function createReportBundle(deps: ReportBundleDeps): ReportBundleResult {
  const entries: Record<string, Uint8Array> = {}

  for (const path of deps.logFiles) {
    try {
      entries[basename(path)] = readFileSync(path)
    } catch {
      // A rotated file may vanish between listing and reading — just skip it.
    }
  }

  const generatedDate = deps.now?.() ?? new Date()
  entries['metadata.json'] = Buffer.from(
    JSON.stringify({ ...deps.metadata, generatedAt: generatedDate.toISOString() }, null, 2),
    'utf8',
  )

  const zipped = zipSync(entries)
  mkdirSync(deps.reportsDir, { recursive: true })
  const zipPath = join(deps.reportsDir, `legalcombo-report-${fileTimestamp(generatedDate)}.zip`)
  writeFileSync(zipPath, zipped)

  return { zipPath, fileCount: Object.keys(entries).length }
}
