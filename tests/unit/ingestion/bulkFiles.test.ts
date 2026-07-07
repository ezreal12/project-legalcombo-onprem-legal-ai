import { describe, expect, it } from 'vitest'
import {
  CASELAW_TABLES,
  bulkFileName,
  bulkFileUrl,
  caselawBulkManifest,
  resolveSnapshotDate,
} from '../../../src/main/ingestion/caselaw/bulkFiles'

describe('bulkFileName', () => {
  it('builds the dated .csv.bz2 filename for a table', () => {
    expect(bulkFileName('opinions', '2026-06-30')).toBe('opinions-2026-06-30.csv.bz2')
    expect(bulkFileName('opinion-clusters', '2026-06-30')).toBe(
      'opinion-clusters-2026-06-30.csv.bz2',
    )
  })
})

describe('bulkFileUrl', () => {
  it('builds the CourtListener S3 bulk-data URL', () => {
    expect(bulkFileUrl('opinions', '2026-06-30')).toBe(
      'https://com-courtlistener-storage.s3-us-west-2.amazonaws.com/bulk-data/opinions-2026-06-30.csv.bz2',
    )
  })
})

describe('resolveSnapshotDate', () => {
  it('resolves to the last day of the most recent completed quarter on or before the reference', () => {
    expect(resolveSnapshotDate(new Date('2026-07-07T00:00:00Z'))).toBe('2026-06-30')
  })

  it('returns the quarter-end date itself when the reference is exactly a quarter end', () => {
    expect(resolveSnapshotDate(new Date('2026-06-30T00:00:00Z'))).toBe('2026-06-30')
  })

  it('rolls back to the prior quarter when just past a quarter start', () => {
    expect(resolveSnapshotDate(new Date('2026-04-01T00:00:00Z'))).toBe('2026-03-31')
  })

  it('handles the December quarter end', () => {
    expect(resolveSnapshotDate(new Date('2026-01-15T00:00:00Z'))).toBe('2025-12-31')
  })
})

describe('caselawBulkManifest', () => {
  it('lists exactly the five needed tables with correct names and urls', () => {
    const manifest = caselawBulkManifest('2026-06-30')
    expect(manifest.map((e) => e.table)).toEqual([
      'courts',
      'dockets',
      'opinion-clusters',
      'citations',
      'opinions',
    ])
    const opinions = manifest.find((e) => e.table === 'opinions')
    expect(opinions?.name).toBe('opinions-2026-06-30.csv.bz2')
    expect(opinions?.url).toContain('/bulk-data/opinions-2026-06-30.csv.bz2')
  })

  it('exposes the five table names as a constant', () => {
    expect(CASELAW_TABLES).toEqual([
      'courts',
      'dockets',
      'opinion-clusters',
      'citations',
      'opinions',
    ])
  })
})
