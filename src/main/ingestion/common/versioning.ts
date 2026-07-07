// Version tagging and manifest shaping for quarterly re-runs.
// versionTag identifies the corpus quarter; ingestRunId is unique per download
// attempt so a re-run never clobbers a prior good corpus (supports TASK-011
// keep-previous-on-failure + rollback).

export interface FileManifestEntry {
  name: string
  bytes: number
  sha256: string
}

export interface CourtCounts {
  clusters: number
  opinions: number
}

export type PerCourtCounts = Record<string, CourtCounts>

export interface IngestManifest {
  snapshotDate: string
  versionTag: string
  ingestRunId: string
  retrievedAt: string
  files: FileManifestEntry[]
  perCourtCounts: PerCourtCounts
  courtCodes: string[]
  toolVersion: string
}

export interface BuildManifestParams {
  snapshotDate: string
  retrievedAt: Date
  files: FileManifestEntry[]
  perCourtCounts: PerCourtCounts
  courtCodes: string[]
  toolVersion: string
}

/** Human-facing corpus version, 'cl-{snapshotDate}'. */
export function versionTag(snapshotDate: string): string {
  return `cl-${snapshotDate}`
}

/** ISO instant with no separators, e.g. '20260707T031500Z'. */
export function compactTimestamp(at: Date): string {
  return at.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

/** Unique-per-attempt run id, '{versionTag}+{compactRetrievedAt}'. */
export function ingestRunId(snapshotDate: string, retrievedAt: Date): string {
  return `${versionTag(snapshotDate)}+${compactTimestamp(retrievedAt)}`
}

/** Assembles the corpus manifest recorded alongside the NDJSON output. */
export function buildManifest(params: BuildManifestParams): IngestManifest {
  return {
    snapshotDate: params.snapshotDate,
    versionTag: versionTag(params.snapshotDate),
    ingestRunId: ingestRunId(params.snapshotDate, params.retrievedAt),
    retrievedAt: params.retrievedAt.toISOString(),
    files: params.files,
    perCourtCounts: params.perCourtCounts,
    courtCodes: params.courtCodes,
    toolVersion: params.toolVersion,
  }
}
