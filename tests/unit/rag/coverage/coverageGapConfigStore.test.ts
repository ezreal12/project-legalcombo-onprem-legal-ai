import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readCoverageGapConfig } from '../../../../src/main/rag/coverage/coverageGapConfigStore'
import {
  COVERAGE_GAP_CONFIG_FILENAME,
  DEFAULT_COVERAGE_GAP_CONFIG,
} from '../../../../src/main/rag/coverage/coverageGapConfig'

describe('readCoverageGapConfig', () => {
  let dir: string

  const writeConfig = (threshold: number): void => {
    writeFileSync(
      join(dir, COVERAGE_GAP_CONFIG_FILENAME),
      JSON.stringify({ confidenceThreshold: threshold }),
      'utf-8',
    )
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'coverage-gap-store-'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('returns the default when no config file exists', () => {
    expect(readCoverageGapConfig(dir)).toEqual(DEFAULT_COVERAGE_GAP_CONFIG)
  })

  it('reads the persisted threshold', () => {
    writeConfig(0.3)
    expect(readCoverageGapConfig(dir)).toEqual({ confidenceThreshold: 0.3 })
  })

  it('re-reads the file live on every call (adjustable without restart)', () => {
    writeConfig(0.3)
    expect(readCoverageGapConfig(dir).confidenceThreshold).toBe(0.3)

    // Change the file between calls — no restart, no cached module state.
    writeConfig(0.9)
    expect(readCoverageGapConfig(dir).confidenceThreshold).toBe(0.9)
  })

  it('falls back to the default on a corrupt file', () => {
    writeFileSync(join(dir, COVERAGE_GAP_CONFIG_FILENAME), '{broken', 'utf-8')
    expect(readCoverageGapConfig(dir)).toEqual(DEFAULT_COVERAGE_GAP_CONFIG)
  })
})
