import { describe, it, expect } from 'vitest'
import { buildCitationSources } from '../../../../src/main/rag/orchestrator/buildCitationSources'
import type { ExpandedHit } from '../../../../src/shared/rag/search'
import type { ChunkMetadata } from '../../../../src/shared/rag/chunk'
import type { RetrievalHit } from '../../../../src/shared/rag/retrieval'

function statuteHit(over: Partial<ExpandedHit> = {}): ExpandedHit {
  const metadata: ChunkMetadata = {
    corpusType: 'statute',
    jurisdiction: 'us-tx',
    documentId: 'penal-6.01',
    documentTitle: 'Requirement of Voluntary Act',
    versionTag: 'tlc-2025-07-01',
    effectiveDate: '1994-09-01',
    citations: [],
    anchorLabel: 'Tex. Penal Code Sec. 6.01',
    sourceUrl: 'https://statutes.capitol.texas.gov/penal/6.01',
    sectionNumber: '6.01',
    structure: { codeName: 'Penal Code' } as ChunkMetadata['structure'],
  }
  const base: RetrievalHit = {
    id: 'c1',
    score: 1,
    text: 'child snippet',
    metadata,
    parentId: 'p1',
    level: 'child',
  }
  return { ...base, confidence: 1, parent: null, ...over }
}

function caseHit(): ExpandedHit {
  const metadata: ChunkMetadata = {
    corpusType: 'caselaw',
    jurisdiction: 'us-tx',
    documentId: 'brooks',
    documentTitle: 'Brooks v. State',
    versionTag: 'cl-2025-06-30',
    effectiveDate: '2020-01-01',
    citations: ['607 S.W.3d 790'],
    anchorLabel: 'Brooks v. State, 607 S.W.3d 790',
    court: 'texcrimapp',
  }
  const base: RetrievalHit = {
    id: 'c2',
    score: 0.8,
    text: 'The court held the act must be voluntary.',
    metadata,
    parentId: null,
    level: 'parent',
  }
  return { ...base, confidence: 0.8, parent: null }
}

describe('buildCitationSources (clickable local sources, zero network — REQ-003)', () => {
  it('resolves a statute citation in the answer to its retrieved source, with span + local text', () => {
    const answer = 'A voluntary act is required under Tex. Penal Code Sec. 6.01.'
    const parent: RetrievalHit = { ...statuteHit(), text: 'FULL SECTION 6.01 TEXT', level: 'parent' }
    const sources = buildCitationSources(answer, [statuteHit({ parent })])

    expect(sources).toHaveLength(1)
    const [c] = sources
    expect(c.label).toBe('Tex. Penal Code Sec. 6.01')
    expect(answer.slice(c.span.start, c.span.end)).toBe('Tex. Penal Code Sec. 6.01')
    expect(c.anchorLabel).toBe('Tex. Penal Code Sec. 6.01')
    expect(c.documentTitle).toBe('Requirement of Voluntary Act')
    // Local source text is the expanded parent section — carried in-memory, no network.
    expect(c.sourceText).toBe('FULL SECTION 6.01 TEXT')
    expect(c.sourceUrl).toBe('https://statutes.capitol.texas.gov/penal/6.01')
  })

  it('falls back to the child text when the hit has no expanded parent', () => {
    const answer = 'See Tex. Penal Code Sec. 6.01.'
    const sources = buildCitationSources(answer, [statuteHit()])
    expect(sources[0].sourceText).toBe('child snippet')
  })

  it('resolves a case-name citation against caselaw hits', () => {
    const answer = 'The rule comes from Brooks v. State.'
    const sources = buildCitationSources(answer, [caseHit()])
    expect(sources).toHaveLength(1)
    expect(sources[0].anchorLabel).toBe('Brooks v. State, 607 S.W.3d 790')
    expect(sources[0].sourceText).toBe('The court held the act must be voluntary.')
  })

  it('omits a parsed citation that does not resolve to any retrieved hit', () => {
    const answer = 'Under Tex. Family Code Sec. 99.99 something.'
    const sources = buildCitationSources(answer, [statuteHit()])
    expect(sources).toHaveLength(0)
  })

  it('returns no sources when the answer contains no citations', () => {
    const sources = buildCitationSources('A plain sentence with no citation.', [statuteHit()])
    expect(sources).toEqual([])
  })
})
