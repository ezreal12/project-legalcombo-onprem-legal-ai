// CourtListener bulk-data file naming, S3 URLs, and quarterly snapshot resolution.
// Verified against the S3 ListBucket XML at
// com-courtlistener-storage.s3-us-west-2.amazonaws.com/?prefix=bulk-data/
// Files are bzip2-compressed CSVs named bulk-data/{table}-{YYYY-MM-DD}.csv.bz2.

const S3_BASE =
  'https://com-courtlistener-storage.s3-us-west-2.amazonaws.com/bulk-data'

/** The five tables required to build the Texas caselaw corpus, in join order. */
export const CASELAW_TABLES = [
  'courts',
  'dockets',
  'opinion-clusters',
  'citations',
  'opinions',
] as const

export type CaselawTable = (typeof CASELAW_TABLES)[number]

export interface BulkFileEntry {
  table: CaselawTable
  name: string
  url: string
}

/** Builds the dated `.csv.bz2` filename for a bulk table. */
export function bulkFileName(table: string, snapshotDate: string): string {
  return `${table}-${snapshotDate}.csv.bz2`
}

/** Builds the full CourtListener S3 URL for a bulk table. */
export function bulkFileUrl(table: string, snapshotDate: string): string {
  return `${S3_BASE}/${bulkFileName(table, snapshotDate)}`
}

/**
 * Resolves the snapshot date to the last day of the most recent completed
 * quarter on or before the reference date. CourtListener publishes quarterly
 * snapshots dated to the last day of Mar/Jun/Sep/Dec.
 */
export function resolveSnapshotDate(reference: Date): string {
  const year = reference.getUTCFullYear()
  // Quarter ends (0-based month, day): Mar=2/31, Jun=5/30, Sep=8/30, Dec=11/31.
  const quarterEnds: Array<{ month: number; day: number }> = [
    { month: 2, day: 31 },
    { month: 5, day: 30 },
    { month: 8, day: 30 },
    { month: 11, day: 31 },
  ]
  // Walk quarter ends from latest to earliest within the reference year,
  // rolling back a year if none is on or before the reference.
  for (let y = year; ; y--) {
    for (let q = quarterEnds.length - 1; q >= 0; q--) {
      const { month: m, day: d } = quarterEnds[q]
      const candidate = new Date(Date.UTC(y, m, d))
      if (candidate.getTime() <= reference.getTime()) {
        return formatUtcDate(candidate)
      }
    }
  }
}

/** Lists the five required bulk files (name + url) for a snapshot date. */
export function caselawBulkManifest(snapshotDate: string): BulkFileEntry[] {
  return CASELAW_TABLES.map((table) => ({
    table,
    name: bulkFileName(table, snapshotDate),
    url: bulkFileUrl(table, snapshotDate),
  }))
}

function formatUtcDate(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
