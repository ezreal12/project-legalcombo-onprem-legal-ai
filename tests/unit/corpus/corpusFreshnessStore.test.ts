import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CORPUS_FRESHNESS_FILENAME } from '../../../src/shared/corpus/freshnessConfig'
import {
  readCorpusFreshness,
  recordCorpusFreshness,
} from '../../../src/main/corpus/corpusFreshnessStore'

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'corpus-fresh-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('corpusFreshnessStore', () => {
  it('reads a never-updated state when no marker exists yet', () => {
    expect(readCorpusFreshness(dir)).toEqual({ lastUpdatedAt: null })
  })

  it('persists a timestamp that a subsequent read returns', () => {
    recordCorpusFreshness(dir, '2026-07-08T00:00:00.000Z')
    expect(readCorpusFreshness(dir)).toEqual({ lastUpdatedAt: '2026-07-08T00:00:00.000Z' })
  })

  it('writes atomically, leaving no temp file behind', () => {
    recordCorpusFreshness(dir, '2026-07-08T00:00:00.000Z')
    const entries = readdirSync(dir)
    expect(entries).toEqual([CORPUS_FRESHNESS_FILENAME])
  })

  it('tolerates a corrupt marker on read (degrades to never-updated)', () => {
    writeFileSync(join(dir, CORPUS_FRESHNESS_FILENAME), '{corrupt', 'utf-8')
    expect(readCorpusFreshness(dir)).toEqual({ lastUpdatedAt: null })
  })

  it('overwrites a previous timestamp on the next successful build', () => {
    recordCorpusFreshness(dir, '2026-01-01T00:00:00.000Z')
    recordCorpusFreshness(dir, '2026-07-08T00:00:00.000Z')
    expect(readCorpusFreshness(dir).lastUpdatedAt).toBe('2026-07-08T00:00:00.000Z')
    // No stale temp artifact from the second write either.
    expect(readdirSync(dir)).toEqual([CORPUS_FRESHNESS_FILENAME])
  })

  it('returns the state it persisted', () => {
    const state = recordCorpusFreshness(dir, '2026-07-08T00:00:00.000Z')
    expect(state).toEqual({ lastUpdatedAt: '2026-07-08T00:00:00.000Z' })
    // sanity: what it returned is what got written
    expect(JSON.parse(readFileSync(join(dir, CORPUS_FRESHNESS_FILENAME), 'utf-8'))).toEqual(state)
  })
})
