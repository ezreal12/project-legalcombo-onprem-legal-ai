import { describe, it, expect } from 'vitest'
import { verifyCitations } from '../../../../src/main/rag/citations/verifyCitations'
import { buildCitationRegistry } from '../../../../src/main/rag/citations/citationRegistry'
import type { ChunkMetadata } from '../../../../src/shared/rag/chunk'

function caselawMeta(title: string, citations: string[]): ChunkMetadata {
  return {
    corpusType: 'caselaw',
    jurisdiction: 'us-tx',
    documentId: `cl-${title}`,
    documentTitle: title,
    versionTag: 'cl-2025-06-30',
    effectiveDate: '2010-10-06',
    citations,
    anchorLabel: title,
    court: 'texcrimapp',
  }
}

function statuteMeta(codeName: string, sectionNumber: string): ChunkMetadata {
  return {
    corpusType: 'statute',
    jurisdiction: 'us-tx',
    documentId: `statute-${sectionNumber}`,
    documentTitle: `${codeName} ${sectionNumber}`,
    versionTag: 'tlc-2025-07-01',
    effectiveDate: '2023-09-01',
    citations: [],
    anchorLabel: `Tex. ${codeName} Sec. ${sectionNumber}`,
    sectionNumber,
    structure: { code: 'PE', codeName, chapter: '2' },
  }
}

// A small real-corpus fixture of genuine Texas authorities.
const registry = buildCitationRegistry([
  caselawMeta('Brooks v. State', ['323 S.W.3d 893']),
  caselawMeta('Jackson v. Virginia', ['443 U.S. 307']),
  caselawMeta('Ex parte Perry', ['483 S.W.3d 884']),
  statuteMeta('Penal Code', '2.05'),
  statuteMeta('Penal Code', '19.02'),
])

describe('verifyCitations - removing fabricated citations (AC1)', () => {
  it('removes a case name that does not exist in the corpus', () => {
    const answer = 'The rule from Nguyen v. Falworth controls this dispute.'
    const result = verifyCitations(answer, registry)

    expect(result.verifiedText).not.toContain('Nguyen v. Falworth')
    expect(result.removed.map((r) => r.raw)).toContain('Nguyen v. Falworth')
    expect(result.removed[0].kind).toBe('caseName')
  })

  it('removes a fabricated reporter citation', () => {
    const result = verifyCitations('See 999 S.W.3d 111 for the holding.', registry)
    expect(result.verifiedText).not.toContain('999 S.W.3d 111')
    expect(result.removed.map((r) => r.raw)).toContain('999 S.W.3d 111')
  })

  it('removes a fabricated citation whose parsed span overlaps an already-verified citation', () => {
    // 'Ex parte Perry' is a real, registered case name. The case-name-vs.
    // pattern also greedily matches 'Perry v. FakeCase' starting mid-span,
    // producing two overlapping parsed candidates over the same text. The
    // fabricated one must still be membership-checked and removed even
    // though its span overlaps the verified 'Ex parte Perry' match.
    const answer = 'The writ in Ex parte Perry v. FakeCase was granted.'
    const result = verifyCitations(answer, registry)

    expect(result.verifiedText).not.toContain('FakeCase')
    expect(result.removed.some((r) => r.raw.includes('FakeCase'))).toBe(true)
    // AC2: the overlapping, genuinely-verified 'Ex parte Perry' citation must
    // survive intact — only the non-overlapping portion of the fabricated
    // span may be excised.
    expect(result.verifiedText).toContain('Ex parte Perry')
  })
})

describe('verifyCitations - preserving real citations (AC2, false-positive regression)', () => {
  const realCitations = [
    'Brooks v. State',
    'Jackson v. Virginia',
    'Ex parte Perry',
    '323 S.W.3d 893',
    '443 U.S. 307',
    'Tex. Penal Code Sec. 2.05',
    'Penal Code § 19.02',
    'Section 2.05 of the Texas Penal Code',
  ]

  for (const cite of realCitations) {
    it(`keeps the genuine citation "${cite}"`, () => {
      const answer = `The court relied on ${cite} when reaching its decision.`
      const result = verifyCitations(answer, registry)
      expect(result.removed).toEqual([])
      expect(result.verifiedText).toContain(cite)
      expect(result.coverageGap).toBe(false)
    })
  }

  it('scrubs only the fake citation from a mixed answer, leaving the real one', () => {
    const answer =
      'Under Brooks v. State, sufficiency is reviewed deferentially, but Smith v. Nowhere is not on point.'
    const result = verifyCitations(answer, registry)

    expect(result.verifiedText).toContain('Brooks v. State')
    expect(result.verifiedText).not.toContain('Smith v. Nowhere')
    expect(result.removed.map((r) => r.raw)).toEqual(['Smith v. Nowhere'])
    expect(result.coverageGap).toBe(false)
  })
})

describe('verifyCitations - coverage-gap downgrade (AC3)', () => {
  it('flags a coverage gap when every cited authority was fabricated', () => {
    const answer = 'This is governed by Doe v. Roe and reinforced by 500 S.W.3d 999.'
    const result = verifyCitations(answer, registry)

    expect(result.removed).toHaveLength(2)
    expect(result.coverageGap).toBe(true)
  })

  it('does not flag a coverage gap when nothing was cited at all', () => {
    const result = verifyCitations('The statute of limitations is a threshold question.', registry)
    expect(result.removed).toEqual([])
    expect(result.coverageGap).toBe(false)
  })

  it('does not flag a coverage gap when at least one citation survives', () => {
    const answer = 'See Brooks v. State; cf. Fake v. Nonexistent.'
    const result = verifyCitations(answer, registry)
    expect(result.coverageGap).toBe(false)
  })
})

describe('verifyCitations - text hygiene', () => {
  it('tidies dangling punctuation left by a removed citation', () => {
    const result = verifyCitations('The rule from Nguyen v. Falworth controls.', registry)
    // No orphaned double spaces and the sentence still ends cleanly.
    expect(result.verifiedText).not.toMatch(/\s{2,}/)
    expect(result.verifiedText).toContain('controls.')
  })
})

describe('verifyCitations - excision scales linearly with answer size (DoS regression)', () => {
  it('removes tens of thousands of fabricated citations from a large answer without quadratic blowup', () => {
    // Each repeat of '1 A. 2 ' is its own fabricated reporter-shaped citation
    // (none registered), so this builds ~20,000 disjoint spans to excise from
    // a ~140KB answer. The old per-removal full-string slice-and-copy loop
    // was O(answerLength * removedCount); the single-pass rewrite is
    // O(answerLength + removedCount log removedCount).
    const fragment = '1 A. 2 '
    const repeats = 20_000
    const answer = fragment.repeat(repeats)

    const start = performance.now()
    const result = verifyCitations(answer, registry)
    const elapsedMs = performance.now() - start

    expect(result.removed.length).toBe(repeats)
    expect(result.verifiedText).not.toMatch(/\d+\s+A\.\s?\d+/)
    // Generous budget: the fixed algorithm finishes in well under this on
    // ordinary hardware, while the old quadratic loop took seconds on inputs
    // this size (~11.8s at 80,000 removals per the security review repro).
    expect(elapsedMs).toBeLessThan(1000)
  })

  it('tidies a huge whitespace-padded answer with zero citations without quadratic blowup', () => {
    // No citation-shaped text at all — this exercises tidy()'s punctuation
    // cleanup pass directly (cut() is a no-op since removed is empty). The
    // old `\s+([,.;:)])` pattern backtracks character-by-character across a
    // long whitespace run that never resolves into a match, which is
    // quadratic in the run length.
    const answer = `Intro. ${' '.repeat(150_000)}Conclusion, end.`

    const start = performance.now()
    const result = verifyCitations(answer, registry)
    const elapsedMs = performance.now() - start

    expect(result.verifiedText).toContain('Intro.')
    expect(result.verifiedText).toContain('Conclusion, end.')
    expect(elapsedMs).toBeLessThan(1000)
  })
})
