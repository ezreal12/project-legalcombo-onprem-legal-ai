import { describe, it, expect } from 'vitest'
import { MetadataContextSummarizer } from '../../../../src/main/rag/chunking/metadataContextSummarizer'
import type { ChunkMetadata } from '../../../../src/shared/rag/chunk'

const summarizer = new MetadataContextSummarizer()

const statuteMeta: ChunkMetadata = {
  corpusType: 'statute',
  jurisdiction: 'us-tx',
  documentId: 'statute-PE-2.05',
  documentTitle: 'PRESUMPTION',
  versionTag: 'tlc-2025-07-01',
  effectiveDate: '2005-09-01',
  citations: [],
  anchorLabel: 'Tex. Penal Code Sec. 2.05',
  sourceUrl: 'https://statutes.capitol.texas.gov/Docs/PE/htm/PE.2.htm#2.05',
  sectionNumber: '2.05',
  structure: {
    code: 'PE',
    codeName: 'PENAL CODE',
    title: 'TITLE 1. INTRODUCTORY PROVISIONS',
    chapter: 'CHAPTER 2. BURDEN OF PROOF',
  },
  repealed: false,
}

const caselawMeta: ChunkMetadata = {
  corpusType: 'caselaw',
  jurisdiction: 'us-tx',
  documentId: 'cl-opinion-12345',
  documentTitle: 'Brooks v. State',
  versionTag: 'cl-2025-06-30',
  effectiveDate: '2010-10-06',
  citations: ['323 S.W.3d 893'],
  anchorLabel: 'Brooks v. State, 323 S.W.3d 893',
  court: 'texcrimapp',
  opinionType: 'lead',
  precedentialStatus: 'Published',
}

describe('MetadataContextSummarizer (statute)', () => {
  it('identifies the source code and section', async () => {
    const summary = await summarizer.summarize({ metadata: statuteMeta, text: '(a) ...' })
    expect(summary).toContain('PENAL CODE')
    expect(summary).toContain('2.05')
    expect(summary).toContain('Texas')
  })

  it('names the subsection when a localPath is given', async () => {
    const summary = await summarizer.summarize({
      metadata: statuteMeta,
      text: '(a) ...',
      localPath: '(a)(1)',
    })
    expect(summary).toContain('(a)(1)')
  })

  it('includes the effective date when present and omits it when null', async () => {
    const withDate = await summarizer.summarize({ metadata: statuteMeta, text: 'x' })
    expect(withDate).toContain('2005-09-01')
    const noDate = await summarizer.summarize({
      metadata: { ...statuteMeta, effectiveDate: null },
      text: 'x',
    })
    expect(noDate).not.toContain('effective')
  })
})

describe('MetadataContextSummarizer (caselaw)', () => {
  it('identifies the case by name and citation', async () => {
    const summary = await summarizer.summarize({ metadata: caselawMeta, text: 'We hold...' })
    expect(summary).toContain('Brooks v. State')
    expect(summary).toContain('323 S.W.3d 893')
  })

  it('still identifies a case that has no reporter citation', async () => {
    const summary = await summarizer.summarize({
      metadata: { ...caselawMeta, citations: [] },
      text: 'We hold...',
    })
    expect(summary).toContain('Brooks v. State')
    // No dangling separators from the empty citation list.
    expect(summary).not.toContain(', ,')
  })
})
