import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseChapterHtml } from '../../../../src/main/ingestion/statutes/parse'
import { toStatuteDocument } from '../../../../src/main/ingestion/statutes/toDocument'
import { chunkStatute } from '../../../../src/main/rag/chunking/statuteChunker'
import { MetadataContextSummarizer } from '../../../../src/main/rag/chunking/metadataContextSummarizer'
import { DEFAULT_CHUNKING_OPTIONS } from '../../../../src/main/rag/chunking/options'
import type { Chunk } from '../../../../src/shared/rag/chunk'
import type { IngestedStatuteDocument } from '../../../../src/shared/ingestion/document'

function makeStatuteDoc(sectionNumber: string, fullText: string): IngestedStatuteDocument {
  return {
    id: `statute-PE-${sectionNumber}`,
    corpusType: 'statute',
    jurisdiction: 'us-tx',
    date: '2005-09-01',
    title: 'SYNTHETIC SECTION',
    fullText,
    citations: [],
    versionTag: 'tlc-2025-07-01',
    sectionNumber,
    catchline: 'SYNTHETIC SECTION',
    structure: { code: 'PE', codeName: 'PENAL CODE', chapter: 'CHAPTER 9. SYNTHETIC' },
    repealed: false,
    history: '',
    provenance: {
      source: 'tlc-statutes',
      license: 'Public Domain Mark 1.0',
      retrievedAt: '2025-07-01T00:00:00.000Z',
      annotationStatus: 'unannotated',
      updateCadence: 'quarterly',
      sourceUrl: 'https://statutes.capitol.texas.gov/x',
      downloadUrl: 'https://tcss.legis.texas.gov/PE.zip',
    },
  }
}

const here = dirname(fileURLToPath(import.meta.url))
const pe2Html = readFileSync(join(here, '../../../fixtures/statutes/pe.2.htm'), 'utf8')

const provenanceCtx = {
  downloadUrl: 'https://tcss.legis.texas.gov/PE.zip',
  retrievedAt: '2025-07-01T00:00:00.000Z',
}

const documents = parseChapterHtml(pe2Html, { code: 'PE' }).map((s) =>
  toStatuteDocument(s, provenanceCtx),
)
const summarizer = new MetadataContextSummarizer()
const chunk = (n: string) => {
  const doc = documents.find((d) => d.sectionNumber === n)
  if (!doc) throw new Error(`no doc for ${n}`)
  return chunkStatute(doc, summarizer, DEFAULT_CHUNKING_OPTIONS)
}

const childrenOf = (chunks: Chunk[]) => chunks.filter((c) => c.level === 'child')
const parentOf = (chunks: Chunk[]) => {
  const parents = chunks.filter((c) => c.level === 'parent')
  expect(parents).toHaveLength(1)
  return parents[0]
}

describe('chunkStatute — structure and offset invariants (all Penal Code Ch. 2 sections)', () => {
  it('emits exactly one parent covering the whole section', async () => {
    for (const doc of documents) {
      const chunks = await chunkStatute(doc, summarizer, DEFAULT_CHUNKING_OPTIONS)
      const parent = parentOf(chunks)
      expect(parent.span).toEqual({ start: 0, end: doc.fullText.length })
      expect(parent.text).toBe(doc.fullText)
      expect(parent.parentId).toBeNull()
    }
  })

  it('every chunk round-trips against the source fullText', async () => {
    for (const doc of documents) {
      const chunks = await chunkStatute(doc, summarizer, DEFAULT_CHUNKING_OPTIONS)
      for (const c of chunks) {
        expect(doc.fullText.slice(c.span.start, c.span.end)).toBe(c.text)
        expect(c.span.start).toBeGreaterThanOrEqual(0)
        expect(c.span.end).toBeLessThanOrEqual(doc.fullText.length)
      }
    }
  })

  it('children give gapless, non-overlapping coverage of the section', async () => {
    for (const doc of documents) {
      const children = childrenOf(await chunkStatute(doc, summarizer, DEFAULT_CHUNKING_OPTIONS))
      expect(children.length).toBeGreaterThanOrEqual(1)
      expect(children[0].span.start).toBe(0)
      for (let i = 1; i < children.length; i++) {
        expect(children[i].span.start).toBe(children[i - 1].span.end)
      }
      expect(children[children.length - 1].span.end).toBe(doc.fullText.length)
    }
  })

  it('every child belongs to exactly one section and references the parent', async () => {
    for (const doc of documents) {
      const chunks = await chunkStatute(doc, summarizer, DEFAULT_CHUNKING_OPTIONS)
      const parent = parentOf(chunks)
      for (const c of childrenOf(chunks)) {
        expect(c.parentId).toBe(parent.id)
        expect(c.metadata.sectionNumber).toBe(doc.sectionNumber)
        expect(c.corpusType).toBe('statute')
      }
    }
  })

  it('prepending the context summary never shifts the offset span', async () => {
    for (const doc of documents) {
      for (const c of await chunkStatute(doc, summarizer, DEFAULT_CHUNKING_OPTIONS)) {
        expect(c.contextSummary.length).toBeGreaterThan(0)
        expect(c.contextualText.endsWith(c.text)).toBe(true)
        expect(c.contextualText).toContain(c.contextSummary)
        expect(doc.fullText.slice(c.span.start, c.span.end)).toBe(c.text)
      }
    }
  })
})

describe('chunkStatute — Ch. 2 acceptance specifics', () => {
  it('2.01 (no subsections) is a single child equal to the whole section', async () => {
    const children = childrenOf(await chunk('2.01'))
    expect(children).toHaveLength(1)
    expect(children[0].text).toBe(documents.find((d) => d.sectionNumber === '2.01')!.fullText)
  })

  it('2.05 splits at (a)/(b), each child starting exactly at its marker', async () => {
    const children = childrenOf(await chunk('2.05'))
    expect(children).toHaveLength(2)
    expect(children[0].span.start).toBe(0)
    expect(children[0].text.startsWith('(a)')).toBe(true)
    expect(children[1].text.startsWith('(b)')).toBe(true)
    // No mid-marker cut: the (b) child begins deep in the section, past the
    // stray in-prose "(b)," reference near the top.
    expect(children[1].span.start).toBeGreaterThan(1000)
  })

  it('2.05 child summaries identify the code, section, and subsection', async () => {
    const children = childrenOf(await chunk('2.05'))
    expect(children[0].contextSummary).toContain('PENAL CODE')
    expect(children[0].contextSummary).toContain('2.05')
    expect(children[0].contextSummary).toContain('(a)')
    expect(children[1].contextSummary).toContain('(b)')
  })

  it('the parent summary identifies the source section', async () => {
    const parent = parentOf(await chunk('2.05'))
    expect(parent.contextSummary).toContain('PENAL CODE')
    expect(parent.contextSummary).toContain('2.05')
  })
})

const sentence = (n: number) =>
  `This is filler sentence number ${n} describing a synthetic statutory rule in detail. `

describe('chunkStatute — recursion and sentence-window fallback (synthetic)', () => {
  it('recurses into (1)/(2)/(3) when a top-level subsection exceeds maxChars', async () => {
    const clause = (label: string) => `${label} ${Array.from({ length: 8 }, (_, i) => sentence(i)).join('')}`
    const fullText =
      `(a) A short leading subsection. ` +
      `(b) ${clause('(1)')}${clause('(2)')}${clause('(3)')}`
    const doc = makeStatuteDoc('9.01', fullText)

    const chunks = await chunkStatute(doc, summarizer, DEFAULT_CHUNKING_OPTIONS)
    const children = childrenOf(chunks)

    // The oversized (b) is broken into its numbered clauses, not left whole.
    expect(children.length).toBeGreaterThan(2)
    // Gapless + round-trip still hold for the recursively split section.
    expect(children[0].span.start).toBe(0)
    for (let i = 1; i < children.length; i++) {
      expect(children[i].span.start).toBe(children[i - 1].span.end)
      expect(doc.fullText.slice(children[i].span.start, children[i].span.end)).toBe(children[i].text)
    }
    expect(children[children.length - 1].span.end).toBe(doc.fullText.length)
    // A recursed child is anchored at a numbered clause path like (b)(2).
    expect(children.some((c) => /\(b\)\(\d\)/.test(c.contextSummary))).toBe(true)
  })

  it('falls back to sentence windows for an oversized section with no markers', async () => {
    const fullText = Array.from({ length: 30 }, (_, i) => sentence(i)).join('').trim()
    const doc = makeStatuteDoc('9.02', fullText)

    const children = childrenOf(await chunkStatute(doc, summarizer, DEFAULT_CHUNKING_OPTIONS))

    expect(children.length).toBeGreaterThan(1)
    // No sentence is cut in half: every child boundary sits at a sentence end.
    for (const c of children) {
      const trimmed = c.text.trim()
      expect(trimmed.endsWith('.')).toBe(true)
    }
    expect(children[0].span.start).toBe(0)
    expect(children[children.length - 1].span.end).toBe(doc.fullText.length)
  })
})
