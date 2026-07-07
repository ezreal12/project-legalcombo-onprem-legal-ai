import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseChapterHtml } from '../../../src/main/ingestion/statutes/parse'

const here = dirname(fileURLToPath(import.meta.url))
const pe2Html = readFileSync(join(here, '../../fixtures/statutes/pe.2.htm'), 'utf8')

const sections = parseChapterHtml(pe2Html, { code: 'PE' })
const byNumber = (n: string) => {
  const s = sections.find((x) => x.sectionNumber === n)
  if (!s) throw new Error(`section ${n} not parsed`)
  return s
}

describe('parseChapterHtml (Penal Code Ch. 2 regression)', () => {
  it('extracts every section anchored in the chapter', () => {
    expect(sections.map((s) => s.sectionNumber)).toEqual(['2.01', '2.02', '2.03', '2.04', '2.05'])
  })

  describe('Sec. 2.01 PROOF BEYOND A REASONABLE DOUBT (pinned)', () => {
    const s = byNumber('2.01')

    it('reads the section number from the anchor', () => {
      expect(s.sectionNumber).toBe('2.01')
    })

    it('reads the catchline without the "Sec. N." prefix or trailing period', () => {
      expect(s.catchline).toBe('PROOF BEYOND A REASONABLE DOUBT')
    })

    it('captures the body text and excludes the heading and history line', () => {
      expect(s.text.startsWith('All persons are presumed to be innocent')).toBe(true)
      expect(s.text).not.toContain('Sec. 2.01')
      expect(s.text).not.toContain('Acts 1973')
    })

    it('carries the running code / title / chapter structure', () => {
      expect(s.structure.code).toBe('PE')
      expect(s.structure.codeName).toBe('PENAL CODE')
      expect(s.structure.title).toBe('TITLE 1. INTRODUCTORY PROVISIONS')
      expect(s.structure.chapter).toBe('CHAPTER 2. BURDEN OF PROOF')
    })

    it('resolves the most-recent effective date and keeps the raw history', () => {
      expect(s.effectiveDate).toBe('1994-09-01')
      expect(s.history).toContain('eff. Sept. 1, 1994')
    })

    it('is not marked repealed', () => {
      expect(s.repealed).toBe(false)
    })
  })

  describe('Sec. 2.05 PRESUMPTION (multi-paragraph history block)', () => {
    const s = byNumber('2.05')

    it('groups the trailing "Amended by:" paragraphs into one history run and picks the latest eff. date', () => {
      expect(s.effectiveDate).toBe('2005-09-01')
      expect(s.history).toContain('September 1, 2005')
    })

    it('keeps subsection bodies while dropping the history line', () => {
      expect(s.text.startsWith('(a)')).toBe(true)
      expect(s.text).not.toContain('Acts 2005')
    })
  })
})
