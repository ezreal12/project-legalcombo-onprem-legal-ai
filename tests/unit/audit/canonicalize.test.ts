import { describe, it, expect } from 'vitest'
import { canonicalizeAuditFields, type CanonicalAuditFields } from '../../../src/main/audit/canonicalize'

function fields(over: Partial<CanonicalAuditFields> = {}): CanonicalAuditFields {
  return {
    userId: 'local-user',
    matterId: null,
    timestamp: '2026-07-07T00:00:00.000Z',
    queryText: 'is a voluntary act required?',
    retrievedSources: [
      { documentId: 'penal-6.01', documentTitle: 'Requirement of Voluntary Act', anchorLabel: 'Tex. Penal Code Sec. 6.01' },
    ],
    responseText: 'A voluntary act is required.',
    coverageGap: false,
    ...over,
  }
}

describe('canonicalizeAuditFields', () => {
  it('is deterministic for the same input', () => {
    expect(canonicalizeAuditFields(fields())).toBe(canonicalizeAuditFields(fields()))
  })

  it('differs when any single field changes', () => {
    const base = canonicalizeAuditFields(fields())

    expect(canonicalizeAuditFields(fields({ userId: 'other-user' }))).not.toBe(base)
    expect(canonicalizeAuditFields(fields({ matterId: 'matter-1' }))).not.toBe(base)
    expect(canonicalizeAuditFields(fields({ timestamp: '2026-07-08T00:00:00.000Z' }))).not.toBe(base)
    expect(canonicalizeAuditFields(fields({ queryText: 'a different query' }))).not.toBe(base)
    expect(canonicalizeAuditFields(fields({ responseText: 'a different response' }))).not.toBe(base)
    expect(canonicalizeAuditFields(fields({ coverageGap: true }))).not.toBe(base)
    expect(
      canonicalizeAuditFields(
        fields({
          retrievedSources: [
            { documentId: 'penal-6.02', documentTitle: 'Other', anchorLabel: 'Tex. Penal Code Sec. 6.02' },
          ],
        }),
      ),
    ).not.toBe(base)
  })

  it('does not confuse a null matterId with the string "null"', () => {
    const nullCanon = canonicalizeAuditFields(fields({ matterId: null }))
    const stringCanon = canonicalizeAuditFields(fields({ matterId: 'null' }))

    expect(nullCanon).not.toBe(stringCanon)
  })

  it('does not confuse field-boundary shifting between adjacent string fields', () => {
    // "ab" + "c" must not canonicalize the same as "a" + "bc".
    const a = canonicalizeAuditFields(fields({ queryText: 'ab', responseText: 'c' }))
    const b = canonicalizeAuditFields(fields({ queryText: 'a', responseText: 'bc' }))

    expect(a).not.toBe(b)
  })
})
