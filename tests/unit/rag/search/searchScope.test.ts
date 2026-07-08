import { describe, expect, it } from 'vitest'
import type { ChunkMetadata } from '../../../../src/shared/rag/chunk'
import type { RetrievalHit } from '../../../../src/shared/rag/retrieval'
import { extractSearchScope } from '../../../../src/main/rag/search/searchScope'

function hit(partial: Partial<ChunkMetadata> & { corpusType: ChunkMetadata['corpusType'] }): RetrievalHit {
  const metadata: ChunkMetadata = {
    jurisdiction: 'us-tx',
    documentId: 'doc',
    documentTitle: 'Doc',
    versionTag: 'v1',
    effectiveDate: null,
    citations: [],
    anchorLabel: 'anchor',
    ...partial,
  }
  return { id: 'id', score: 1, text: 't', metadata, parentId: null, level: 'child' }
}

describe('extractSearchScope', () => {
  it('collects distinct jurisdictions in first-seen order', () => {
    const scope = extractSearchScope(
      [hit({ corpusType: 'statute', jurisdiction: 'us-tx' }), hit({ corpusType: 'caselaw', jurisdiction: 'us-fed' }), hit({ corpusType: 'statute', jurisdiction: 'us-tx' })],
      null,
    )
    expect(scope.jurisdictions).toEqual(['us-tx', 'us-fed'])
  })

  it('collects distinct courts from caselaw hits and ignores hits with no court', () => {
    const scope = extractSearchScope(
      [
        hit({ corpusType: 'caselaw', court: 'texcrimapp' }),
        hit({ corpusType: 'statute' }), // no court
        hit({ corpusType: 'caselaw', court: 'texapp' }),
        hit({ corpusType: 'caselaw', court: 'texcrimapp' }),
      ],
      null,
    )
    expect(scope.courts).toEqual(['texcrimapp', 'texapp'])
  })

  it('passes the corpus as-of date straight through', () => {
    const scope = extractSearchScope([hit({ corpusType: 'statute' })], '2025-07-01')
    expect(scope.asOfDate).toBe('2025-07-01')
  })

  it('returns empty scope arrays and a null date for no hits', () => {
    expect(extractSearchScope([], null)).toEqual({ jurisdictions: [], courts: [], asOfDate: null })
  })

  it('excludes matter hits from the jurisdiction/court banner (matter metadata is not jurisdictional)', () => {
    const scope = extractSearchScope(
      [
        hit({ corpusType: 'statute', jurisdiction: 'us-tx' }),
        hit({ corpusType: 'matter', jurisdiction: '', court: undefined }),
      ],
      null,
    )
    expect(scope.jurisdictions).toEqual(['us-tx'])
    expect(scope.jurisdictions).not.toContain('')
    expect(scope.courts).toEqual([])
  })
})
