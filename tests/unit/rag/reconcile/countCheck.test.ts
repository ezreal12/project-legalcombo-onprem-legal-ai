import { describe, expect, it } from 'vitest'
import { checkCourtCounts } from '../../../../src/main/rag/reconcile/countCheck'
import type { PerCourtCounts } from '../../../../src/main/ingestion/common/versioning'

const CONFIG = { minRatio: 0.9, maxRatio: 1.3 }

function counts(opinionsByCourt: Record<string, number>): PerCourtCounts {
  const out: PerCourtCounts = {}
  for (const [court, opinions] of Object.entries(opinionsByCourt)) {
    out[court] = { clusters: opinions, opinions }
  }
  return out
}

describe('checkCourtCounts', () => {
  it('passes and marks skipped when there is no previous snapshot to compare against', () => {
    const result = checkCourtCounts(counts({ tex: 100 }), null, CONFIG)

    expect(result.skipped).toBe(true)
    expect(result.verdict).toBe('pass')
    expect(result.failures).toEqual([])
  })

  it('passes when every court stays inside the ratio band', () => {
    const result = checkCourtCounts(counts({ tex: 105, texapp: 98 }), counts({ tex: 100, texapp: 100 }), CONFIG)

    expect(result.skipped).toBe(false)
    expect(result.verdict).toBe('pass')
    expect(result.failures).toEqual([])
  })

  it('fails and names the court on a sharp drop below minRatio', () => {
    const result = checkCourtCounts(counts({ tex: 50 }), counts({ tex: 100 }), CONFIG)

    expect(result.verdict).toBe('fail')
    expect(result.failures).toHaveLength(1)
    expect(result.failures[0]).toContain('tex')
  })

  it('fails on a spike above maxRatio', () => {
    const result = checkCourtCounts(counts({ tex: 200 }), counts({ tex: 100 }), CONFIG)

    expect(result.verdict).toBe('fail')
    expect(result.failures[0]).toContain('tex')
  })

  it('fails when a court present in the previous snapshot is now missing entirely', () => {
    const result = checkCourtCounts(counts({ tex: 100 }), counts({ tex: 100, texapp: 100 }), CONFIG)

    expect(result.verdict).toBe('fail')
    expect(result.failures.join(' ')).toContain('texapp')
  })

  it('does not treat a brand-new court (absent before) as a failure', () => {
    const result = checkCourtCounts(counts({ tex: 100, texcrimapp: 40 }), counts({ tex: 100 }), CONFIG)

    expect(result.verdict).toBe('pass')
    expect(result.failures).toEqual([])
    // The new court is still recorded in the deltas for audit.
    expect(result.deltas.some((d) => d.court === 'texcrimapp')).toBe(true)
  })

  it('does not flag a court whose previous snapshot had zero opinions — no baseline to compute a ratio against', () => {
    const result = checkCourtCounts(counts({ tex: 5 }), counts({ tex: 0 }), CONFIG)

    expect(result.verdict).toBe('pass')
    expect(result.failures).toEqual([])
    const delta = result.deltas.find((d) => d.court === 'tex')
    expect(delta).toEqual({ court: 'tex', previousOpinions: 0, currentOpinions: 5, ratio: null })
  })
})
