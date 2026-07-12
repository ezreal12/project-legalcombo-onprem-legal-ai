import { zipSync } from 'fflate'
import type { AuditLogEntry } from '../../shared/audit/auditSearch'
import type { AuditExportFormat } from '../../shared/auditExportIpcChannels'
import { buildAuditCsv } from './buildAuditCsv'
import { buildAuditPdf, type AuditPdfCheckpoint } from './buildAuditPdf'

/** A checkpoint plus the public key needed to verify it, as embedded in the export bundle. */
export interface AuditExportCheckpoint extends AuditPdfCheckpoint {
  readonly publicKeyPem: string
}

export interface BuildAuditExportBundleOptions {
  readonly entries: readonly AuditLogEntry[]
  readonly format: AuditExportFormat
  /** `null` only for the (rare) empty-log case where no checkpoint exists yet. */
  readonly checkpoint: AuditExportCheckpoint | null
  readonly guideText: string
  readonly fontBytes: Uint8Array
}

/**
 * Assembles the audit-log export ZIP bundle (TASK-019 / DR-005): a
 * human-facing ledger (CSV or PDF, the user's choice) PLUS the lossless,
 * machine-verifiable files a recipient needs to independently re-verify the
 * hash chain and Ed25519 signature after the fact — mirrors
 * `reportBundle.ts`'s zipSync shape/naming.
 */
export async function buildAuditExportBundle(
  options: BuildAuditExportBundleOptions,
): Promise<Uint8Array> {
  const entries: Record<string, Uint8Array> = {
    'audit-log-entries.json': Buffer.from(JSON.stringify(options.entries, null, 2), 'utf8'),
    '검증안내.txt': Buffer.from(options.guideText, 'utf8'),
  }

  if (options.format === 'csv') {
    entries['audit-log.csv'] = Buffer.from(buildAuditCsv(options.entries), 'utf8')
  } else {
    entries['audit-log.pdf'] = await buildAuditPdf({
      entries: options.entries,
      checkpoint: options.checkpoint,
      guideText: options.guideText,
      fontBytes: options.fontBytes,
    })
  }

  if (options.checkpoint) {
    const { publicKeyPem, ...checkpointFields } = options.checkpoint
    entries['checkpoint.json'] = Buffer.from(JSON.stringify(checkpointFields, null, 2), 'utf8')
    entries['public-key.pem'] = Buffer.from(publicKeyPem, 'utf8')
  }

  return zipSync(entries)
}
