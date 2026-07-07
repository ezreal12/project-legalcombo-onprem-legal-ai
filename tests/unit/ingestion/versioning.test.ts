import { describe, expect, it } from 'vitest'
import {
  buildManifest,
  compactTimestamp,
  ingestRunId,
  versionTag,
} from '../../../src/main/ingestion/common/versioning'

describe('versionTag', () => {
  it('derives the human-facing corpus version from the snapshot date', () => {
    expect(versionTag('2026-06-30')).toBe('cl-2026-06-30')
  })
})

describe('compactTimestamp', () => {
  it('renders an ISO instant with no separators', () => {
    expect(compactTimestamp(new Date('2026-07-07T03:15:00.000Z'))).toBe('20260707T031500Z')
  })
})

describe('ingestRunId', () => {
  it('is deterministic under an injected clock', () => {
    const at = new Date('2026-07-07T03:15:00Z')
    expect(ingestRunId('2026-06-30', at)).toBe('cl-2026-06-30+20260707T031500Z')
  })

  it('produces distinct run ids for two runs of the same snapshot', () => {
    const a = ingestRunId('2026-06-30', new Date('2026-07-07T03:15:00Z'))
    const b = ingestRunId('2026-06-30', new Date('2026-07-07T09:45:12Z'))
    expect(a).not.toBe(b)
  })
})

describe('buildManifest', () => {
  it('records snapshot identity, files, and both count granularities', () => {
    const manifest = buildManifest({
      snapshotDate: '2026-06-30',
      retrievedAt: new Date('2026-07-07T03:15:00Z'),
      files: [{ name: 'opinions-2026-06-30.csv.bz2', bytes: 1234, sha256: 'abc' }],
      perCourtCounts: {
        tex: { clusters: 3, opinions: 4 },
        texapp: { clusters: 1, opinions: 1 },
      },
      courtCodes: ['tex', 'texapp', 'texcrimapp'],
      toolVersion: '0.1.0',
    })

    expect(manifest.versionTag).toBe('cl-2026-06-30')
    expect(manifest.ingestRunId).toBe('cl-2026-06-30+20260707T031500Z')
    expect(manifest.snapshotDate).toBe('2026-06-30')
    expect(manifest.retrievedAt).toBe('2026-07-07T03:15:00.000Z')
    expect(manifest.files[0]).toEqual({
      name: 'opinions-2026-06-30.csv.bz2',
      bytes: 1234,
      sha256: 'abc',
    })
    expect(manifest.perCourtCounts.tex).toEqual({ clusters: 3, opinions: 4 })
    expect(manifest.courtCodes).toEqual(['tex', 'texapp', 'texcrimapp'])
    expect(manifest.toolVersion).toBe('0.1.0')
  })
})
