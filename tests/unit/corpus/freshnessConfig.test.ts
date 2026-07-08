import { describe, it, expect } from 'vitest'
import {
  CORPUS_FRESHNESS_FILENAME,
  corpusFreshnessFilePath,
  parseFreshness,
  serializeFreshness,
  withLastUpdatedAt,
} from '../../../src/shared/corpus/freshnessConfig'

const NEVER = { lastUpdatedAt: null }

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
