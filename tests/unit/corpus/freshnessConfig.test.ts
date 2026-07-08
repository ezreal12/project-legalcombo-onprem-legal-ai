import { describe, it, expect } from 'vitest'
import {
  CORPUS_FRESHNESS_FILENAME,
  CORPUS_STALENESS_THRESHOLD_DAYS,
  corpusFreshnessFilePath,
  evaluateCorpusStaleness,
  parseFreshness,
  serializeFreshness,
  withLastUpdatedAt,
} from '../../../src/shared/corpus/freshnessConfig'

const NEVER = { lastUpdatedAt: null }

/** Build an ISO timestamp `days` before `now`. */
function daysBefore(now: Date, days: number): string {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
}

describe('corpusFreshnessFilePath', () => {
  it('joins the canonical filename under the given userData directory', () => {
    expect(corpusFreshnessFilePath('/data')).toBe(`/data/${CORPUS_FRESHNESS_FILENAME}`)
  })
})

describe('parseFreshness', () => {
  it('round-trips a serialized state', () => {
    const state = withLastUpdatedAt('2026-07-08T00:00:00.000Z')
    expect(parseFreshness(serializeFreshness(state))).toEqual(state)
  })

  it('treats a missing file (null) as never-updated', () => {
    expect(parseFreshness(null)).toEqual(NEVER)
  })

  it('tolerates a corrupt file as never-updated rather than throwing', () => {
    expect(parseFreshness('{not json')).toEqual(NEVER)
    expect(parseFreshness('[]')).toEqual(NEVER)
    expect(parseFreshness('null')).toEqual(NEVER)
  })

  it('ignores a non-string lastUpdatedAt', () => {
    expect(parseFreshness('{"lastUpdatedAt": 123}')).toEqual(NEVER)
  })
})

describe('withLastUpdatedAt', () => {
  it('produces a state carrying the given ISO timestamp', () => {
    expect(withLastUpdatedAt('2026-07-08T00:00:00.000Z')).toEqual({
      lastUpdatedAt: '2026-07-08T00:00:00.000Z',
    })
  })
})

describe('evaluateCorpusStaleness (PRD-RSCH-REQ-005 "100일 초과" warning)', () => {
  const now = new Date('2026-07-08T00:00:00.000Z')

  it('is not stale when the corpus was never built (unknown freshness)', () => {
    expect(evaluateCorpusStaleness(null, now)).toEqual({
      stale: false,
      ageDays: null,
      lastUpdatedAt: null,
    })
  })

  it('is not stale exactly at the 100-day threshold (boundary is exclusive)', () => {
    const result = evaluateCorpusStaleness(daysBefore(now, CORPUS_STALENESS_THRESHOLD_DAYS), now)
    expect(result.stale).toBe(false)
    expect(result.ageDays).toBe(100)
  })

  it('is stale once the corpus is older than 100 days', () => {
    const result = evaluateCorpusStaleness(daysBefore(now, 101), now)
    expect(result.stale).toBe(true)
    expect(result.ageDays).toBe(101)
  })

  it('is not stale for a fresh corpus', () => {
    expect(evaluateCorpusStaleness(daysBefore(now, 3), now).stale).toBe(false)
  })

  it('tolerates a malformed timestamp as unknown freshness rather than throwing', () => {
    expect(evaluateCorpusStaleness('not-a-date', now)).toEqual({
      stale: false,
      ageDays: null,
      lastUpdatedAt: 'not-a-date',
    })
  })
})
