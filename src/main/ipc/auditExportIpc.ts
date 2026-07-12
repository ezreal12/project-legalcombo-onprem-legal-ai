import { join } from 'node:path'
import {
  AUDIT_EXPORT_CHANNEL,
  type AuditExportFormat,
  type AuditExportRequest,
  type AuditExportResult,
} from '../../shared/auditExportIpcChannels'
import type { AuditSearchResult } from '../../shared/auditSearchIpcChannels'
import {
  MAX_AUDIT_SEARCH_RESULTS,
  assertAuditSearchFilter,
  type AuditLogEntry,
  type AuditSearchFilter,
} from '../../shared/audit/auditSearch'
import {
  AUDIT_POSITIONING_NOTICE,
  buildAuditVerificationGuideText,
  buildAuditTruncationNotice,
} from '../../shared/audit/auditVerificationGuide'
import type { AuditExportCheckpoint } from '../audit/buildAuditExportBundle'

/**
 * The single method this module needs from Electron's `ipcMain`. Injected as an
 * interface (rather than importing `ipcMain` directly) so the handler is
 * unit-testable under Node without an Electron runtime — mirrors `matterIpc.ts`.
 */
export interface IpcHandleRegistrar {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

/** Fields the export bundle needs; `null` only for the empty-audit-log case. */
export interface AuditExportCheckpointFields {
  readonly seq: number
  readonly headHash: string
  readonly signature: string
  readonly pubkeyId: string
  readonly createdUtc: string
}

export interface AuditExportIpcDeps {
  readonly search: (filter: AuditSearchFilter) => AuditSearchResult
  /**
   * Sign a fresh checkpoint over the current chain head (idempotent —
   * `createCheckpoint` no-ops if the latest checkpoint already covers it),
   * so the exported checkpoint actually attests to what's being exported
   * rather than a stale periodic one. `null` only when the audit log is
   * empty (no head to checkpoint).
   */
  readonly ensureCheckpoint: () => AuditExportCheckpointFields | null
  readonly getPublicKeyPem: () => string
  readonly buildBundle: (options: {
    entries: readonly AuditLogEntry[]
    format: AuditExportFormat
    checkpoint: AuditExportCheckpoint | null
    guideText: string
  }) => Promise<Uint8Array>
  readonly writeFile: (path: string, bytes: Uint8Array) => Promise<void>
  readonly revealFile: (path: string) => void
  readonly exportsDir: string
  readonly now?: () => Date
}

const VALID_FORMATS: readonly AuditExportFormat[] = ['pdf', 'csv']

function assertRequest(payload: unknown): AuditExportRequest {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('audit export requires a request object')
  }
  const { filter, format } = payload as Partial<AuditExportRequest>
  const validatedFilter = assertAuditSearchFilter(filter)
  if (!VALID_FORMATS.includes(format as AuditExportFormat)) {
    throw new Error(`audit export format must be one of ${VALID_FORMATS.join(', ')}`)
  }
  return { filter: validatedFilter, format: format as AuditExportFormat }
}

/** Filesystem-safe timestamp: 2026-07-08T09-08-07-000Z (no ':' or '.' — valid on Windows). */
function fileTimestamp(date: Date): string {
  return date.toISOString().replace(/[:.]/g, '-')
}

/**
 * Register the audit-log export IPC handler (TASK-019 / DR-005): search →
 * ensure a fresh checkpoint → build the verifiable bundle → write it under
 * `userData/exports/` → reveal it, or trap any failure into `{ok:false,
 * error}` (mirrors `errorLogIpc.ts`'s `createReportAndReveal`). Call once
 * inside `startApp()`.
 */
export function registerAuditExportIpc(ipc: IpcHandleRegistrar, deps: AuditExportIpcDeps): void {
  ipc.handle(AUDIT_EXPORT_CHANNEL, async (_event, payload): Promise<AuditExportResult> => {
    let request: AuditExportRequest
    try {
      request = assertRequest(payload)
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }

    try {
      const { entries, truncated } = deps.search(request.filter)
      const checkpointFields = deps.ensureCheckpoint()
      const checkpoint: AuditExportCheckpoint | null = checkpointFields
        ? { ...checkpointFields, publicKeyPem: deps.getPublicKeyPem() }
        : null

      const baseGuideText = checkpoint
        ? buildAuditVerificationGuideText({
            pubkeyId: checkpoint.pubkeyId,
            checkpointSeq: checkpoint.seq,
          })
        : AUDIT_POSITIONING_NOTICE
      // A capped result must never silently look like a complete export —
      // note the cap directly in the bundle's own guide text (embedded in
      // 검증안내.txt and the PDF's "검증 안내" section), not just in the
      // in-app UI, so a recipient reading only the exported files still
      // sees it.
      const guideText = truncated
        ? `${baseGuideText}\n\n${buildAuditTruncationNotice(MAX_AUDIT_SEARCH_RESULTS)}`
        : baseGuideText

      const bundle = await deps.buildBundle({
        entries,
        format: request.format,
        checkpoint,
        guideText,
      })

      const now = deps.now ?? (() => new Date())
      const path = join(
        deps.exportsDir,
        `legalcombo-audit-export-${request.format}-${fileTimestamp(now())}.zip`,
      )
      await deps.writeFile(path, bundle)
      deps.revealFile(path)

      return { ok: true, entryCount: entries.length, truncated }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })
}
