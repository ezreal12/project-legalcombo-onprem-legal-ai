import { describe, it, expect } from 'vitest'
import { canonicalizeCheckpointFields } from '../../../src/main/audit/canonicalizeCheckpoint'

describe('canonicalizeCheckpointFields', () => {
  it('serializes fields into a fixed-order JSON array', () => {
    const canonical = canonicalizeCheckpointFields({
      seq: 5,
      headHash: 'abc123',
      pubkeyId: 'deadbeef',
      createdUtc: '2026-07-12T00:00:00.000Z',
    })

    expect(canonical).toBe(
      JSON.stringify([5, 'abc123', 'deadbeef', '2026-07-12T00:00:00.000Z']),
    )
  })

  it('produces different output when any single field changes (no ambiguous concatenation)', () => {
    const base = canonicalizeCheckpointFields({
      seq: 1,
      headHash: 'h1',
      pubkeyId: 'p1',
      createdUtc: 't1',
    })
    const changedSeq = canonicalizeCheckpointFields({
      seq: 2,
      headHash: 'h1',
      pubkeyId: 'p1',
      createdUtc: 't1',
    })
    const changedHash = canonicalizeCheckpointFields({
      seq: 1,
      headHash: 'h2',
      pubkeyId: 'p1',
      createdUtc: 't1',
    })

    expect(changedSeq).not.toBe(base)
    expect(changedHash).not.toBe(base)
  })

  it('is deterministic for identical inputs', () => {
    const fields = { seq: 10, headHash: 'hh', pubkeyId: 'pk', createdUtc: 'ts' }

    expect(canonicalizeCheckpointFields(fields)).toBe(canonicalizeCheckpointFields(fields))
  })
})
