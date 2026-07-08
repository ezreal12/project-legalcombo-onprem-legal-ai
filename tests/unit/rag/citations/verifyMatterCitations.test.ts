import { describe, it, expect } from 'vitest'
import { verifyMatterCitations } from '../../../../src/main/rag/citations/verifyMatterCitations'
import type { MatterCitation, MatterCitationRegistry } from '../../../../src/shared/rag/matterCitation'

/** A registry over a fixed (documentId, ordinal) → content map. */
function registryOf(entries: Array<[string, number, string]>): MatterCitationRegistry {
  const map = new Map(entries.map(([doc, ord, content]) => [`${doc}#${ord}`, content]))
  return { lookup: (documentId, ordinal) => map.get(`${documentId}#${ordinal}`) }
}

const cite = (documentId: string, ordinal: number, quote: string): MatterCitation => ({
  documentId,
  ordinal,
  quote,
})

describe('verifyMatterCitations (위치앵커 검증 — position-anchor verification)', () => {
  const registry = registryOf([['d1', 0, 'The plaintiff filed a motion to dismiss on Tuesday.']])

  it('keeps a citation whose anchor exists and whose quote round-trips at that position', () => {
    const result = verifyMatterCitations([cite('d1', 0, 'filed a motion to dismiss')], registry)

    expect(result.verified.map((c) => c.quote)).toEqual(['filed a motion to dismiss'])
    expect(result.removed).toEqual([])
    expect(result.coverageGap).toBe(false)
  })

  it('scrubs a citation whose anchor (documentId, ordinal) does not exist in the matter', () => {
    const result = verifyMatterCitations([cite('d1', 99, 'filed a motion')], registry)

    expect(result.verified).toEqual([])
    expect(result.removed).toHaveLength(1)
    expect(result.coverageGap).toBe(true)
  })

  it('scrubs a citation whose anchor exists but whose quoted text does NOT round-trip (misquote — the case that distinguishes 위치앵커 검증 from 존재 검증)', () => {
    const result = verifyMatterCitations([cite('d1', 0, 'settled the case for one million dollars')], registry)

    expect(result.verified).toEqual([])
    expect(result.removed).toHaveLength(1)
    expect(result.coverageGap).toBe(true)
  })

  it('round-trips whitespace-insensitively so reflowed quotes still verify', () => {
    const result = verifyMatterCitations([cite('d1', 0, 'filed   a\nmotion')], registry)

    expect(result.verified).toHaveLength(1)
    expect(result.coverageGap).toBe(false)
  })

  it('does not flag a coverage gap when at least one citation verifies', () => {
    const result = verifyMatterCitations(
      [cite('d1', 0, 'motion to dismiss'), cite('d1', 0, 'nonexistent quoted words')],
      registry,
    )

    expect(result.verified).toHaveLength(1)
    expect(result.removed).toHaveLength(1)
    expect(result.coverageGap).toBe(false)
  })

  it('is not a coverage gap when the answer cited nothing at all', () => {
    const result = verifyMatterCitations([], registry)

    expect(result.coverageGap).toBe(false)
  })
})
