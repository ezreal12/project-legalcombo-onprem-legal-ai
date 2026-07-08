import { describe, it, expect } from 'vitest'
import { buildCitationRegistry } from '../../../../src/main/rag/citations/citationRegistry'
import { parseCitations } from '../../../../src/main/rag/citations/parseCitations'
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
    anchorLabel: citations.length ? `${title}, ${citations[0]}` : title,
    court: 'texcrimapp',
  }
}

function statuteMeta(codeName: string, sectionNumber: string): ChunkMetadata {
  return {
    corpusType: 'statute',
    jurisdiction: 'us-tx',
    documentId: `statute-${codeName}-${sectionNumber}`,
    documentTitle: `${codeName} Sec. ${sectionNumber}`,
    versionTag: 'tlc-2025-07-01',
    effectiveDate: '2023-09-01',
    citations: [],
    anchorLabel: `Tex. ${codeName} Sec. ${sectionNumber}`,
    sectionNumber,
    structure: {
      code: 'PE',
      codeName,
      chapter: '2',
    },
  }
}

const registry = buildCitationRegistry([
  caselawMeta('Brooks v. State', ['323 S.W.3d 893']),
  statuteMeta('Penal Code', '2.05'),
])

const only = (text: string) => {
  const [c] = parseCitations(text)
  return c
}

describe('buildCitationRegistry', () => {
  it('recognizes a reporter citation that exists in the corpus', () => {
    expect(registry.has(only('323 S.W.3d 893'))).toBe(true)
  })

  it('recognizes a case name that exists in the corpus', () => {
    expect(registry.has(only('Brooks v. State'))).toBe(true)
  })

  it('recognizes a statute section (including a subsection citation)', () => {
    expect(registry.has(only('Tex. Penal Code Sec. 2.05'))).toBe(true)
    expect(registry.has(only('Penal Code § 2.05(a)'))).toBe(true)
  })

  it('rejects citations absent from the corpus', () => {
    expect(registry.has(only('999 S.W.3d 111'))).toBe(false)
    expect(registry.has(only('Nguyen v. State'))).toBe(false)
    expect(registry.has(only('Family Code Sec. 2.05'))).toBe(false)
  })

  it('checks each kind against its own index (no cross-kind collisions)', () => {
    // A case-name lookup must not be satisfied by a reporter/statute entry.
    expect(registry.has(only('Penal Code v. State'))).toBe(false)
  })
})
