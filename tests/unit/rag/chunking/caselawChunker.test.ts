import { describe, it, expect } from 'vitest'
import { chunkCaselaw } from '../../../../src/main/rag/chunking/caselawChunker'
import { MetadataContextSummarizer } from '../../../../src/main/rag/chunking/metadataContextSummarizer'
import { DEFAULT_CHUNKING_OPTIONS } from '../../../../src/main/rag/chunking/options'
import type { Chunk } from '../../../../src/shared/rag/chunk'
import type { IngestedCaselawDocument } from '../../../../src/shared/ingestion/document'

const summarizer = new MetadataContextSummarizer()

function makeCaselawDoc(fullText: string): IngestedCaselawDocument {
  return {
    id: 'cl-opinion-777',
    corpusType: 'caselaw',
    court: 'texcrimapp',
    jurisdiction: 'us-tx',
    date: '2010-10-06',
    title: 'Brooks v. State',
    fullText,
    citations: [{ reporter: 'S.W.3d', volume: '323', page: '893', text: '323 S.W.3d 893' }],
    versionTag: 'cl-2025-06-30',
    precedentialStatus: 'Published',
    opinionType: 'lead',
    provenance: {
      source: 'courtlistener-bulk',
      license: 'Public Domain Mark 1.0',
      retrievedAt: '2025-06-30T00:00:00.000Z',
      annotationStatus: 'unannotated',
      updateCadence: 'quarterly',
      snapshotDate: '2025-06-30',
      sourceFiles: ['opinions.csv'],
    },
  }
}

const sentence = (n: number) =>
  `The court considered argument number ${n} at length before reaching its conclusion. `

const parents = (chunks: Chunk[]) => chunks.filter((c) => c.level === 'parent')
const children = (chunks: Chunk[]) => chunks.filter((c) => c.level === 'child')

describe('chunkCaselaw — plain opinion (no detectable structure)', () => {
  const fullText = Array.from({ length: 20 }, (_, i) => sentence(i)).join('').trim()

  it('treats the whole opinion as a single parent', async () => {
    const chunks = await chunkCaselaw(makeCaselawDoc(fullText), summarizer, DEFAULT_CHUNKING_OPTIONS)
    const ps = parents(chunks)
    expect(ps).toHaveLength(1)
    expect(ps[0].span).toEqual({ start: 0, end: fullText.length })
    expect(ps[0].text).toBe(fullText)
    expect(ps[0].parentId).toBeNull()
  })

  it('produces sentence-window children that tile the opinion and reference the parent', async () => {
    const chunks = await chunkCaselaw(makeCaselawDoc(fullText), summarizer, DEFAULT_CHUNKING_OPTIONS)
    const parent = parents(chunks)[0]
    const kids = children(chunks)

    expect(kids.length).toBeGreaterThan(1)
    expect(kids[0].span.start).toBe(0)
    for (let i = 1; i < kids.length; i++) {
      expect(kids[i].span.start).toBe(kids[i - 1].span.end)
    }
    expect(kids[kids.length - 1].span.end).toBe(fullText.length)
    for (const k of kids) {
      expect(k.parentId).toBe(parent.id)
      expect(k.corpusType).toBe('caselaw')
      // No sentence cut in half.
      expect(k.text.trim().endsWith('.')).toBe(true)
    }
  })

  it('every chunk round-trips against the source fullText', async () => {
    const chunks = await chunkCaselaw(makeCaselawDoc(fullText), summarizer, DEFAULT_CHUNKING_OPTIONS)
    for (const c of chunks) {
      expect(fullText.slice(c.span.start, c.span.end)).toBe(c.text)
    }
  })

  it('child summaries identify the case by name and citation', async () => {
    const chunks = await chunkCaselaw(makeCaselawDoc(fullText), summarizer, DEFAULT_CHUNKING_OPTIONS)
    for (const c of children(chunks)) {
      expect(c.contextSummary).toContain('Brooks v. State')
      expect(c.contextSummary).toContain('323 S.W.3d 893')
    }
  })
})

describe('chunkCaselaw — opinion with Roman-numeral logical sections', () => {
  // A synthetic opinion whose sections are headed "I. BACKGROUND", etc.
  const section = (roman: string, heading: string, n: number) =>
    `${roman}. ${heading} ${Array.from({ length: 4 }, (_, i) => sentence(n + i)).join('')}`
  const fullText = (
    'Brooks appeals his conviction. ' +
    section('I', 'BACKGROUND', 1) +
    section('II', 'STANDARD OF REVIEW', 10) +
    section('III', 'ANALYSIS', 20)
  ).trim()

  it('splits into multiple parents that gaplessly cover the opinion', async () => {
    const chunks = await chunkCaselaw(makeCaselawDoc(fullText), summarizer, DEFAULT_CHUNKING_OPTIONS)
    const ps = parents(chunks)
    expect(ps.length).toBeGreaterThanOrEqual(3)
    expect(ps[0].span.start).toBe(0)
    for (let i = 1; i < ps.length; i++) {
      expect(ps[i].span.start).toBe(ps[i - 1].span.end)
    }
    expect(ps[ps.length - 1].span.end).toBe(fullText.length)
  })

  it('keeps every child within its own parent boundary', async () => {
    const chunks = await chunkCaselaw(makeCaselawDoc(fullText), summarizer, DEFAULT_CHUNKING_OPTIONS)
    const ps = parents(chunks)
    for (const kid of children(chunks)) {
      const parent = ps.find((p) => p.id === kid.parentId)
      expect(parent).toBeDefined()
      expect(kid.span.start).toBeGreaterThanOrEqual(parent!.span.start)
      expect(kid.span.end).toBeLessThanOrEqual(parent!.span.end)
    }
  })

  it('round-trips every chunk against the source', async () => {
    const chunks = await chunkCaselaw(makeCaselawDoc(fullText), summarizer, DEFAULT_CHUNKING_OPTIONS)
    for (const c of chunks) {
      expect(fullText.slice(c.span.start, c.span.end)).toBe(c.text)
    }
  })
})
