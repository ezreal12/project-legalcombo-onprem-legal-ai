import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseChapterHtml } from '../../../src/main/ingestion/statutes/parse'

const here = dirname(fileURLToPath(import.meta.url))
const pe2Html = readFileSync(join(here, '../../fixtures/statutes/pe.2.htm'), 'utf8')
const cn2Html = readFileSync(join(here, '../../fixtures/statutes/cn.2.htm'), 'utf8')
const i11Html = readFileSync(join(here, '../../fixtures/statutes/i1.1.htm'), 'utf8')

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

describe('parseChapterHtml (Texas Constitution Art. 2 — Article-based structure, real TLC fixture)', () => {
  const cnSections = parseChapterHtml(cn2Html, { code: 'CN' })

  it('extracts the article-numbered section', () => {
    expect(cnSections.map((s) => s.sectionNumber)).toEqual(['2.1'])
  })

  it('reads the catchline from the "Sec. N." head', () => {
    expect(cnSections[0].catchline).toBe('SEPARATION OF POWERS OF GOVERNMENT AMONG THREE DEPARTMENTS')
  })

  it('records the code name and treats the ARTICLE header as the chapter-equivalent container', () => {
    expect(cnSections[0].structure.code).toBe('CN')
    expect(cnSections[0].structure.codeName).toBe('THE TEXAS CONSTITUTION')
    expect(cnSections[0].structure.chapter).toBe('ARTICLE 2. THE POWERS OF GOVERNMENT')
  })
})

describe('parseChapterHtml (Insurance Code Ch. 1 — legacy Art.-numbered sections, real TLC fixture)', () => {
  const i1Sections = parseChapterHtml(i11Html, { code: 'I1' })
  const byNumber = (n: string) => {
    const s = i1Sections.find((x) => x.sectionNumber === n)
    if (!s) throw new Error(`section ${n} not parsed`)
    return s
  }

  it('extracts both legacy Article-numbered sections', () => {
    expect(i1Sections.map((s) => s.sectionNumber)).toEqual(['1.04D', '1.09-1'])
  })

  it('reads the catchline from the "Art. N." head and excludes it from the body', () => {
    const s = byNumber('1.04D')
    expect(s.catchline).toBe('DUTIES OF COMPTROLLER')
    expect(s.text).not.toContain('Art. 1.04D')
    expect(s.text.trim().startsWith('(a)')).toBe(true)
  })

  it('carries the TITLE/CHAPTER structure for the legacy-numbered code', () => {
    const s = byNumber('1.04D')
    expect(s.structure.codeName).toBe('INSURANCE CODE - NOT CODIFIED')
    expect(s.structure.title).toBe('TITLE 1. THE INSURANCE CODE OF 1951')
    expect(s.structure.chapter).toBe('CHAPTER 1. THE BOARD, ITS POWERS AND DUTIES')
  })

  it('resolves the effective date from the trailing history for the second section', () => {
    const s = byNumber('1.09-1')
    expect(s.catchline).toBe('REPRESENTED BY THE ATTORNEY GENERAL')
    expect(s.effectiveDate).toBe('2009-04-01')
  })
})

// Synthetic fixtures below intentionally reuse the real TLC markup shape
// (center+bold <p> structural headers, anchor-only <p> section markers) but
// are hand-written so each test can isolate one branch without depending on
// a byte-exact source file.
function syntheticChapter(bodyHtml: string): string {
  return `<html><body><pre>${bodyHtml}</pre></body></html>`
}

describe('parseChapterHtml (repealed detection, synthetic fixture)', () => {
  it('marks a section repealed when the catchline says so', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">EXAMPLE CODE</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. EXAMPLE</p>
      <p class="left"><a name="1.01"></a></p>
      <p class="left"><a>Sec. 1.01.  REPEALED.</a></p>
      <p class="left">Acts 1999, 76th Leg., ch. 1, Sec. 1, eff. Sept. 1, 1999.</p>
    `)

    const [section] = parseChapterHtml(html, { code: 'EX' })

    expect(section.repealed).toBe(true)
  })

  it('marks a section repealed when the history starts with "Repealed"', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">EXAMPLE CODE</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. EXAMPLE</p>
      <p class="left"><a name="1.02"></a></p>
      <p class="left"><a>Sec. 1.02.  DEFINITIONS.</a>  In this chapter, "widget" means a thing.</p>
      <p class="left">Repealed by Acts 2001, 77th Leg., ch. 2, Sec. 1, eff. Sept. 1, 2001.</p>
    `)

    const [section] = parseChapterHtml(html, { code: 'EX' })

    expect(section.repealed).toBe(true)
  })

  it('leaves an ordinary section unrepealed', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">EXAMPLE CODE</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. EXAMPLE</p>
      <p class="left"><a name="1.03"></a></p>
      <p class="left"><a>Sec. 1.03.  DEFINITIONS.</a>  In this chapter, "widget" means a thing.</p>
      <p class="left">Acts 1999, 76th Leg., ch. 1, Sec. 1, eff. Sept. 1, 1999.</p>
    `)

    const [section] = parseChapterHtml(html, { code: 'EX' })

    expect(section.repealed).toBe(false)
  })
})

describe('parseChapterHtml (SUBTITLE/SUBCHAPTER structure, synthetic fixture)', () => {
  it('tracks SUBTITLE and SUBCHAPTER headers and clears the stale one on a later TITLE/CHAPTER header', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">EXAMPLE CODE</p>
      <p class="center" style="font-weight:bold;">TITLE 1. FIRST TITLE</p>
      <p class="center" style="font-weight:bold;">SUBTITLE A. FIRST SUBTITLE</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. FIRST CHAPTER</p>
      <p class="center" style="font-weight:bold;">SUBCHAPTER A. FIRST SUBCHAPTER</p>
      <p class="left"><a name="1.01"></a></p>
      <p class="left"><a>Sec. 1.01.  IN FIRST SUBCHAPTER.</a>  Body text.</p>
      <p class="left">Acts 1999, 76th Leg., ch. 1, Sec. 1, eff. Sept. 1, 1999.</p>
      <p class="center" style="font-weight:bold;">CHAPTER 2. SECOND CHAPTER</p>
      <p class="left"><a name="2.01"></a></p>
      <p class="left"><a>Sec. 2.01.  AFTER NEW CHAPTER.</a>  Body text.</p>
      <p class="left">Acts 1999, 76th Leg., ch. 1, Sec. 1, eff. Sept. 1, 1999.</p>
      <p class="center" style="font-weight:bold;">TITLE 2. SECOND TITLE</p>
      <p class="left"><a name="3.01"></a></p>
      <p class="left"><a>Sec. 3.01.  AFTER NEW TITLE.</a>  Body text.</p>
      <p class="left">Acts 1999, 76th Leg., ch. 1, Sec. 1, eff. Sept. 1, 1999.</p>
    `)

    const sections = parseChapterHtml(html, { code: 'EX' })
    const byNumber = (n: string) => {
      const s = sections.find((x) => x.sectionNumber === n)
      if (!s) throw new Error(`section ${n} not parsed`)
      return s
    }

    const first = byNumber('1.01')
    expect(first.structure.title).toBe('TITLE 1. FIRST TITLE')
    expect(first.structure.subtitle).toBe('SUBTITLE A. FIRST SUBTITLE')
    expect(first.structure.chapter).toBe('CHAPTER 1. FIRST CHAPTER')
    expect(first.structure.subchapter).toBe('SUBCHAPTER A. FIRST SUBCHAPTER')

    const afterNewChapter = byNumber('2.01')
    expect(afterNewChapter.structure.chapter).toBe('CHAPTER 2. SECOND CHAPTER')
    expect(afterNewChapter.structure.subchapter).toBeUndefined()
    // A new CHAPTER header does not clear the running subtitle.
    expect(afterNewChapter.structure.subtitle).toBe('SUBTITLE A. FIRST SUBTITLE')

    const afterNewTitle = byNumber('3.01')
    expect(afterNewTitle.structure.title).toBe('TITLE 2. SECOND TITLE')
    expect(afterNewTitle.structure.subtitle).toBeUndefined()
    expect(afterNewTitle.structure.subchapter).toBeUndefined()
  })
})

describe('parseChapterHtml (malformed section anchor rejection)', () => {
  it('throws instead of propagating an anchor value outside the allow-listed section-number format', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">EXAMPLE CODE</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. EXAMPLE</p>
      <p class="left"><a name="1.01/../etc"></a></p>
      <p class="left"><a>Sec. 1.01.  DEFINITIONS.</a>  Body text.</p>
      <p class="left">Acts 1999, 76th Leg., ch. 1, Sec. 1, eff. Sept. 1, 1999.</p>
    `)

    expect(() => parseChapterHtml(html, { code: 'EX' })).toThrow(/section anchor/i)
  })
})

// TLC HTML uses <a name="..."> anchors for BOTH real sections AND structural
// bookmarks (subchapter letters like "A"/"B", numeric article markers like "1").
// A bookmark anchor is immediately followed by a centred-bold structural header;
// a real section anchor is followed by a "Sec./Art. N." head or by body text.
// Treating every anchor as a section (the old behaviour) both crashed on the
// non-numeric bookmark names and minted bogus empty sections — so ingestion must
// discriminate by what follows the anchor.
describe('parseChapterHtml (structural bookmark anchors are not sections)', () => {
  it('drops a subchapter-letter bookmark anchor immediately followed by a SUBCHAPTER header', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">EXAMPLE CODE</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. EXAMPLE</p>
      <p class="left"><a name="A"></a></p>
      <p class="center" style="font-weight:bold;">SUBCHAPTER A. GENERAL PROVISIONS</p>
      <p class="left"><a name="1.01"></a></p>
      <p class="left"><a>Sec. 1.01.  DEFINITIONS.</a>  Body text.</p>
      <p class="left">Acts 1999, 76th Leg., ch. 1, Sec. 1, eff. Sept. 1, 1999.</p>
    `)

    const sections = parseChapterHtml(html, { code: 'EX' })

    expect(sections.map((s) => s.sectionNumber)).toEqual(['1.01'])
    // The dropped bookmark's SUBCHAPTER header still lands on the real section.
    expect(sections[0].structure.subchapter).toBe('SUBCHAPTER A. GENERAL PROVISIONS')
  })

  it('drops a numeric ARTICLE bookmark anchor (Constitution-style) followed by an ARTICLE header', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">THE TEXAS CONSTITUTION</p>
      <p class="left"><a name="3"></a></p>
      <p class="center" style="font-weight:bold;">ARTICLE 3. LEGISLATIVE DEPARTMENT</p>
      <p class="left"><a name="3.1"></a></p>
      <p class="left"><a>Sec. 1.  SENATE AND HOUSE OF REPRESENTATIVES.</a>  Body text.</p>
      <p class="left">(Feb. 15, 1876.)</p>
    `)

    const sections = parseChapterHtml(html, { code: 'CN' })

    expect(sections.map((s) => s.sectionNumber)).toEqual(['3.1'])
    expect(sections[0].structure.chapter).toBe('ARTICLE 3. LEGISLATIVE DEPARTMENT')
  })

  it('does not drop a real section that has body text but no "Sec." head (appendix/preamble)', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">THE TEXAS CONSTITUTION</p>
      <p class="center" style="font-weight:bold;">APPENDIX</p>
      <p class="left"><a name="AP.1"></a></p>
      <p class="left">A temporary provision may be included in a joint resolution.</p>
      <p class="left"><a name="AP.2"></a></p>
      <p class="left">2. H.J.R. No. 58, Section 3, 76th Legislature.</p>
    `)

    const sections = parseChapterHtml(html, { code: 'CN' })

    expect(sections.map((s) => s.sectionNumber)).toEqual(['AP.1', 'AP.2'])
    expect(sections[0].text).toContain('A temporary provision')
  })
})

describe('parseChapterHtml (broadened real section-number formats)', () => {
  it('accepts a letter-prefixed section number (preamble)', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">THE TEXAS CONSTITUTION</p>
      <p class="left"><a name="PR.1"></a></p>
      <p class="left">Humbly invoking the blessings of Almighty God.</p>
    `)

    const [section] = parseChapterHtml(html, { code: 'CN' })

    expect(section.sectionNumber).toBe('PR.1')
  })

  it('trims stray whitespace around an anchor name', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">EXAMPLE CODE</p>
      <p class="center" style="font-weight:bold;">CHAPTER 38. EXAMPLE</p>
      <p class="left"><a name=" 38.435"></a></p>
      <p class="left"><a>Sec. 38.435.  DUTY.</a>  Body text.</p>
      <p class="left">Acts 1999, 76th Leg., ch. 1, Sec. 1, eff. Sept. 1, 1999.</p>
    `)

    const [section] = parseChapterHtml(html, { code: 'EX' })

    expect(section.sectionNumber).toBe('38.435')
  })

  it('accepts a revised-civil-statutes article number with letters and parentheses', () => {
    const html = syntheticChapter(`
      <p class="center" style="font-weight:bold;">INSURANCE CODE - NOT CODIFIED</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. EXAMPLE</p>
      <p class="left"><a name="6243e.2(1)"></a></p>
      <p class="left"><a>Art. 6243e.2(1).  FIREFIGHTERS.</a>  Body text.</p>
      <p class="left">Acts 1997, 75th Leg., ch. 1, eff. Sept. 1, 1997.</p>
    `)

    const [section] = parseChapterHtml(html, { code: 'I3' })

    expect(section.sectionNumber).toBe('6243e.2(1)')
  })
})
