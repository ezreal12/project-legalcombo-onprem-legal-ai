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

/** Wraps an array as an async iterable, mirroring how a streamed NDJSON read
 *  feeds sampleDocuments one document at a time (never a materialized array). */
async function* asAsyncIterable<T>(items: T[]): AsyncGenerator<T> {
  for (const item of items) yield item
}

describe('sampleDocuments', () => {
  it('returns exactly n previews with title and a truncated text preview', async () => {
    const previews = await sampleDocuments(docs, 10, 123)
    expect(previews).toHaveLength(10)
    for (const p of previews) {
      expect(p.title).toMatch(/^Case o\d+$/)
      expect(p.textPreview.length).toBeLessThanOrEqual(200)
      expect(p.id).toMatch(/^o\d+$/)
    }
  })

  it('is deterministic for a fixed seed', async () => {
    const a = (await sampleDocuments(docs, 5, 42)).map((p) => p.id)
    const b = (await sampleDocuments(docs, 5, 42)).map((p) => p.id)
    expect(a).toEqual(b)
  })

  it('selects a different set for a different seed', async () => {
    const a = (await sampleDocuments(docs, 5, 1)).map((p) => p.id)
    const b = (await sampleDocuments(docs, 5, 999)).map((p) => p.id)
    expect(a).not.toEqual(b)
  })

  it('returns all documents when n exceeds the corpus size', async () => {
    const small = docs.slice(0, 3)
    expect(await sampleDocuments(small, 10, 7)).toHaveLength(3)
  })

  it('reservoir-samples from an async iterable, consuming it exactly once without materializing it first', async () => {
    let yielded = 0
    async function* countingGen(): AsyncGenerator<IngestedDocument> {
      for (const d of docs) {
        yielded += 1
        yield d
      }
    }

    const previews = await sampleDocuments(countingGen(), 10, 123)

    expect(previews).toHaveLength(10)
    expect(yielded).toBe(docs.length) // the source was streamed through, once
    // Every sampled id must be a real, unique document from the source.
    const ids = previews.map((p) => p.id)
    expect(new Set(ids).size).toBe(10)
    for (const id of ids) expect(docs.some((d) => d.id === id)).toBe(true)
  })

  it('gives every document a chance of being selected from an async stream (not just a prefix)', async () => {
    // Sample many times with different seeds; over enough draws, ids from
    // late in the stream must appear — proves this isn't just "take first n".
    const lateIds = new Set(docs.slice(-5).map((d) => d.id))
    let sawLateId = false
    for (let seed = 0; seed < 30 && !sawLateId; seed++) {
      const previews = await sampleDocuments(asAsyncIterable(docs), 5, seed)
      if (previews.some((p) => lateIds.has(p.id))) sawLateId = true
    }
    expect(sawLateId).toBe(true)
  })
})
