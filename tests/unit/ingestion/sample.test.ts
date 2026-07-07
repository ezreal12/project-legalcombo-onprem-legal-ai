import { describe, expect, it } from 'vitest'
import type { IngestedDocument } from '../../../src/shared/ingestion/document'
import { sampleDocuments } from '../../../src/main/ingestion/caselaw/sample'

function doc(id: string, text: string): IngestedDocument {
  return {
    id,
    corpusType: 'caselaw',
    court: 'tex',
    jurisdiction: 'us-tx',
    date: '2020-01-01',
    title: `Case ${id}`,
    fullText: text,
    citations: [],
    provenance: {
      source: 'courtlistener-bulk',
      license: 'Public Domain Mark 1.0',
      retrievedAt: '2026-07-07T00:00:00.000Z',
      snapshotDate: '2026-06-30',
      sourceFiles: [],
      annotationStatus: 'unannotated',
      updateCadence: 'quarterly',
    },
    versionTag: 'cl-2026-06-30',
  }
}

const docs = Array.from({ length: 50 }, (_, i) => doc(`o${i}`, `Body text number ${i} `.repeat(20)))

describe('sampleDocuments', () => {
  it('returns exactly n previews with title and a truncated text preview', () => {
    const previews = sampleDocuments(docs, 10, 123)
    expect(previews).toHaveLength(10)
    for (const p of previews) {
      expect(p.title).toMatch(/^Case o\d+$/)
      expect(p.textPreview.length).toBeLessThanOrEqual(200)
      expect(p.id).toMatch(/^o\d+$/)
    }
  })

  it('is deterministic for a fixed seed', () => {
    const a = sampleDocuments(docs, 5, 42).map((p) => p.id)
    const b = sampleDocuments(docs, 5, 42).map((p) => p.id)
    expect(a).toEqual(b)
  })

  it('selects a different set for a different seed', () => {
    const a = sampleDocuments(docs, 5, 1).map((p) => p.id)
    const b = sampleDocuments(docs, 5, 999).map((p) => p.id)
    expect(a).not.toEqual(b)
  })

  it('returns all documents when n exceeds the corpus size', () => {
    const small = docs.slice(0, 3)
    expect(sampleDocuments(small, 10, 7)).toHaveLength(3)
  })
})
