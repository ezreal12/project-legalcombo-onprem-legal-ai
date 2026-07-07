import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseChapterHtml } from '../../../../src/main/ingestion/statutes/parse'
import { toStatuteDocument } from '../../../../src/main/ingestion/statutes/toDocument'
import { chunkDocument } from '../../../../src/main/rag/chunking'
import type { ContextSummarizer } from '../../../../src/shared/rag/contextSummarizer'
import type { IngestedCaselawDocument } from '../../../../src/shared/ingestion/document'

const here = dirname(fileURLToPath(import.meta.url))
const pe2Html = readFileSync(join(here, '../../../fixtures/statutes/pe.2.htm'), 'utf8')
const statuteDocs = parseChapterHtml(pe2Html, { code: 'PE' }).map((s) =>
  toStatuteDocument(s, {
    downloadUrl: 'https://tcss.legis.texas.gov/PE.zip',
    retrievedAt: '2025-07-01T00:00:00.000Z',
  }),
)

const caselawDoc: IngestedCaselawDocument = {
  id: 'cl-opinion-777',
  corpusType: 'caselaw',
  court: 'texcrimapp',
  jurisdiction: 'us-tx',
  date: '2010-10-06',
  title: 'Brooks v. State',
  fullText: 'We granted review to reconsider the standard. We hold the evidence sufficient.',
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

describe('chunkDocument — dispatch', () => {
  it('routes a statute document to the statute chunker', async () => {
    const chunks = await chunkDocument(statuteDocs.find((d) => d.sectionNumber === '2.05')!)
    expect(chunks.every((c) => c.corpusType === 'statute')).toBe(true)
    expect(chunks.some((c) => c.level === 'parent')).toBe(true)
  })

  it('routes a caselaw document to the caselaw chunker', async () => {
    const chunks = await chunkDocument(caselawDoc)
    expect(chunks.every((c) => c.corpusType === 'caselaw')).toBe(true)
  })

  it('wires the deterministic metadata summarizer by default', async () => {
    const chunks = await chunkDocument(caselawDoc)
    for (const c of chunks) expect(c.contextSummary.length).toBeGreaterThan(0)
  })

  it('honors an injected custom summarizer (LLM drop-in seam)', async () => {
    const fixed: ContextSummarizer = { summarize: async () => 'CUSTOM SUMMARY' }
    const chunks = await chunkDocument(caselawDoc, { summarizer: fixed })
    for (const c of chunks) {
      expect(c.contextSummary).toBe('CUSTOM SUMMARY')
      expect(c.contextualText.startsWith('CUSTOM SUMMARY\n\n')).toBe(true)
    }
  })
})

describe('chunkDocument — acceptance: 10-chunk sample identifies the source document', () => {
  it('every chunk of Penal Code Ch. 2 carries a summary naming the code and section', async () => {
    const chunks = (
      await Promise.all(statuteDocs.map((doc) => chunkDocument(doc)))
    ).flat()

    // A whole chapter yields well over ten chunks.
    expect(chunks.length).toBeGreaterThanOrEqual(10)

    const sample = chunks.slice(0, 10)
    for (const c of sample) {
      expect(c.contextSummary).toContain('PENAL CODE')
      expect(c.contextSummary).toContain(c.metadata.sectionNumber!)
      // The anchor round-trips so a citation click can show the original.
      const doc = statuteDocs.find((d) => d.id === c.documentId)!
      expect(doc.fullText.slice(c.span.start, c.span.end)).toBe(c.text)
    }
  })

  it('a caselaw sample summary names the case and its citation', async () => {
    const chunks = await chunkDocument(caselawDoc)
    for (const c of chunks) {
      expect(c.contextSummary).toContain('Brooks v. State')
      expect(c.contextSummary).toContain('323 S.W.3d 893')
    }
  })
})
