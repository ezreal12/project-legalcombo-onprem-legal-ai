import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseChapterHtml } from '../../../src/main/ingestion/statutes/parse'
import { toStatuteDocument } from '../../../src/main/ingestion/statutes/toDocument'

const here = dirname(fileURLToPath(import.meta.url))
const pe2Html = readFileSync(join(here, '../../fixtures/statutes/pe.2.htm'), 'utf8')
const parsed201 = parseChapterHtml(pe2Html, { code: 'PE' }).find((s) => s.sectionNumber === '2.01')!

const ctx = {
  downloadUrl: 'https://tcss.legis.texas.gov/resources/Zips/PE.htm.zip',
  retrievedAt: '2026-07-07T12:00:00.000Z',
}

describe('toStatuteDocument', () => {
  const doc = toStatuteDocument(parsed201, ctx)

  it('emits the shared IngestedDocument contract as the statute variant', () => {
    expect(doc.corpusType).toBe('statute')
    expect(doc.id).toBe('statute-PE-2.01')
    expect(doc.jurisdiction).toBe('us-tx')
    expect(doc.versionTag).toBe('tlc-2026-07-07')
    // Statutes are primary law, not citing sources — no reporter citations.
    expect(doc.citations).toEqual([])
  })

  it('preserves the parsed section body and structure', () => {
    expect(doc.sectionNumber).toBe('2.01')
    expect(doc.catchline).toBe('PROOF BEYOND A REASONABLE DOUBT')
    // Common `title` mirrors the section catchline; common `date` carries the
    // most-recent effective date.
    expect(doc.title).toBe('PROOF BEYOND A REASONABLE DOUBT')
    expect(doc.fullText.startsWith('All persons are presumed to be innocent')).toBe(true)
    expect(doc.date).toBe('1994-09-01')
    expect(doc.structure.code).toBe('PE')
  })

  it('attaches unannotated TLC source and retrieval-time provenance metadata', () => {
    expect(doc.provenance.source).toBe('tlc-statutes')
    expect(doc.provenance.annotationStatus).toBe('unannotated')
    expect(doc.provenance.downloadUrl).toBe('https://tcss.legis.texas.gov/resources/Zips/PE.htm.zip')
    expect(doc.provenance.retrievedAt).toBe('2026-07-07T12:00:00.000Z')
  })

  it('derives the canonical per-section source URL', () => {
    expect(doc.provenance.sourceUrl).toBe(
      'https://statutes.capitol.texas.gov/Docs/PE/htm/PE.2.htm#2.01',
    )
  })
})

// The appendix/legacy URL scheme below is pinned as a regression against the
// code's actual `chapterOf`/`canonicalSourceUrl` output (sectionNumber.split('.')[0]),
// NOT verified against a live statutes.capitol.texas.gov appendix/article file —
// those forms aren't reachable through the 31 codified codes exercised by the
// live coverage test (see README "Scope note"). Live verification of this URL
// shape is a tracked follow-up.
describe('toStatuteDocument (canonical source URL, broadened section-number formats)', () => {
  it('derives the chapter segment from a letter-prefixed appendix section number', () => {
    const html = `<html><body><pre>
      <p class="center" style="font-weight:bold;">THE TEXAS CONSTITUTION</p>
      <p class="center" style="font-weight:bold;">APPENDIX</p>
      <p class="left"><a name="AP.1"></a></p>
      <p class="left">A temporary provision may be included in a joint resolution.</p>
    </pre></body></html>`
    const [parsed] = parseChapterHtml(html, { code: 'CN' })

    const doc = toStatuteDocument(parsed, ctx)

    expect(doc.sectionNumber).toBe('AP.1')
    expect(doc.provenance.sourceUrl).toBe(
      'https://statutes.capitol.texas.gov/Docs/CN/htm/CN.AP.htm#AP.1',
    )
  })

  it('derives the chapter segment from a revised-civil-statutes article number with letters and parentheses', () => {
    const html = `<html><body><pre>
      <p class="center" style="font-weight:bold;">INSURANCE CODE - NOT CODIFIED</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. EXAMPLE</p>
      <p class="left"><a name="6243e.2(1)"></a></p>
      <p class="left"><a>Art. 6243e.2(1).  FIREFIGHTERS.</a>  Body text.</p>
      <p class="left">Acts 1997, 75th Leg., ch. 1, eff. Sept. 1, 1997.</p>
    </pre></body></html>`
    const [parsed] = parseChapterHtml(html, { code: 'I3' })

    const doc = toStatuteDocument(parsed, ctx)

    expect(doc.sectionNumber).toBe('6243e.2(1)')
    expect(doc.provenance.sourceUrl).toBe(
      'https://statutes.capitol.texas.gov/Docs/I3/htm/I3.6243e.htm#6243e.2(1)',
    )
  })
})
