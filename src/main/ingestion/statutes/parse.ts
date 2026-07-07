import { parse, type HTMLElement } from 'node-html-parser'
import type { StatuteStructure } from '../../../shared/corpus/documentFormat'
import { parseEffectiveDate } from './effectiveDate'

// A statute section as extracted from a single chapter HTML file, before the
// provenance envelope is attached (see toStatuteDocument). parseChapterHtml is
// PURE: string in, sections out, zero IO and zero network.
export interface ParsedSection {
  sectionNumber: string
  catchline: string
  text: string
  structure: StatuteStructure
  effectiveDate: string | null
  history: string
  repealed: boolean
}

export interface ChapterContext {
  // Two-letter TLC code (e.g. 'PE'); the HTML only carries the long code name.
  code: string
}

// TLC amendment-history paragraphs begin with one of these verbs.
const HISTORY_START = /^(Acts|Added by|Amended by|Reenacted|Repealed|Renumbered|Transferred|Redesignated)\b/

// Most codified titles head each section "Sec. N. ...", but codes that retain
// pre-codification numbering (e.g. I1, Insurance Code - Not Codified) head
// theirs "Art. N. ..." instead.
const SECTION_HEAD = /^(?:Sec|Art)\.\s/
const SECTION_HEAD_TEXT = /^(?:Sec|Art)\.\s+\S+\.\s+(.+?)\.?$/

// Section numbers are taken verbatim from the remote HTML's anchor and flow
// into the document id and canonical source URL, so only a bounded, known-good
// charset is accepted: an alphanumeric lead followed by letters/digits/dots/
// hyphens/parentheses. This spans every real TLC form — plain '2.01', '1.04D',
// '1.09-1', letter-prefixed appendix/preamble numbers 'AP.1'/'PR.1', and
// revised-civil-statutes articles '6243e.2(1)'/'4413(47e-1)' — while still
// rejecting path/quote/space characters that could poison an id or URL. Only
// confirmed sections are checked (see finalize); structural bookmark anchors
// are dropped earlier and never reach this guard.
const SECTION_NUMBER = /^[A-Za-z0-9][A-Za-z0-9.()-]*$/

function normalize(text: string): string {
  // \s in JS also matches U+00A0, collapsing TLC non-breaking spaces.
  return text.replace(/\s+/g, ' ').trim()
}

function classOf(p: HTMLElement): string {
  return p.getAttribute('class') ?? ''
}

function styleOf(p: HTMLElement): string {
  return p.getAttribute('style') ?? ''
}

// A structural header is a centred, bold paragraph naming the code / title /
// subtitle / chapter / subchapter the following sections belong to.
function isStructuralHeader(p: HTMLElement): boolean {
  return classOf(p).includes('center') && /font-weight:\s*bold/.test(styleOf(p))
}

// An anchor paragraph holds only <a name="..."> markers and no visible text;
// the first name is the anchor value (trimmed — a few real anchors carry a
// stray leading space). This value is only a *candidate* section number: it may
// instead be a structural bookmark (a subchapter letter, a numeric article
// marker) that the caller discriminates by what follows the anchor.
function sectionAnchorNumber(p: HTMLElement): string | null {
  if (normalize(p.text) !== '') return null
  const named = p.querySelectorAll('a').filter((a) => a.getAttribute('name'))
  if (named.length === 0) return null
  const name = (named[0].getAttribute('name') ?? '').trim()
  return name === '' ? null : name
}

function applyHeader(structure: StatuteStructure, headerText: string): void {
  if (/^TITLE\b/.test(headerText)) {
    structure.title = headerText
    delete structure.subtitle
    delete structure.subchapter
  } else if (/^SUBTITLE\b/.test(headerText)) {
    structure.subtitle = headerText
  } else if (/^CHAPTER\b/.test(headerText) || /^ARTICLE\b/.test(headerText)) {
    // The Texas Constitution (CN) is organized by Article/Section rather than
    // Title/Chapter/Section; ARTICLE is its chapter-equivalent container.
    structure.chapter = headerText
    delete structure.subchapter
  } else if (/^SUBCHAPTER\b/.test(headerText)) {
    structure.subchapter = headerText
  } else {
    structure.codeName = headerText
  }
}

interface OpenSection {
  sectionNumber: string
  structure: StatuteStructure
  catchline: string
  bodyParts: string[]
  historyParts: string[]
  phase: 'awaitingHead' | 'body' | 'history'
}

// A just-opened section that has accumulated nothing yet. Such a section is a
// structural bookmark anchor (immediately followed by a subchapter/article
// header), not a real section, so it is discarded rather than emitted.
function isEmptyProvisional(open: OpenSection): boolean {
  return (
    open.phase === 'awaitingHead' &&
    open.catchline === '' &&
    open.bodyParts.length === 0 &&
    open.historyParts.length === 0
  )
}

function finalize(open: OpenSection): ParsedSection {
  if (!SECTION_NUMBER.test(open.sectionNumber)) {
    throw new Error(
      `Unexpected section anchor format in ${open.structure.code}: ${JSON.stringify(open.sectionNumber)}`,
    )
  }
  const text = normalize(open.bodyParts.join(' '))
  const history = normalize(open.historyParts.join(' '))
  const repealed = /\brepealed\b/i.test(open.catchline) || /^Repealed\b/.test(history)
  return {
    sectionNumber: open.sectionNumber,
    catchline: open.catchline,
    text,
    structure: { ...open.structure },
    effectiveDate: parseEffectiveDate(history),
    history,
    repealed,
  }
}

// Parses one TLC chapter HTML file into its constituent sections. The document
// is a flat stream of <p> paragraphs inside a <pre>; structural headers set the
// running title/chapter state, section anchors start a section, the bold
// "Sec. N." head carries the catchline, indented paragraphs are the body, and a
// trailing "Acts ... eff. <date>" run is the amendment history.
export function parseChapterHtml(html: string, ctx: ChapterContext): ParsedSection[] {
  // TLC wraps the statute stream in <pre>, which node-html-parser exposes as a
  // single raw-text node; re-parse its inner HTML to recover the <p> elements.
  const root = parse(html)
  const pre = root.querySelector('pre')
  const content = pre ? parse(pre.innerHTML) : root
  const paragraphs = content.querySelectorAll('p')

  const structure: StatuteStructure = { code: ctx.code, codeName: '', chapter: '' }
  const sections: ParsedSection[] = []
  let open: OpenSection | null = null

  for (const p of paragraphs) {
    if (isStructuralHeader(p)) {
      // The immediately-preceding anchor was a structural bookmark (subchapter
      // letter or numeric article marker), not a section; drop it so it is not
      // emitted as an empty section.
      if (open && isEmptyProvisional(open)) open = null
      applyHeader(structure, normalize(p.text))
      continue
    }

    const anchorNumber = sectionAnchorNumber(p)
    if (anchorNumber) {
      if (open) {
        if (isEmptyProvisional(open)) open = null
        else sections.push(finalize(open))
      }
      open = {
        sectionNumber: anchorNumber,
        structure: { ...structure },
        catchline: '',
        bodyParts: [],
        historyParts: [],
        phase: 'awaitingHead',
      }
      continue
    }

    if (!open) continue

    const pText = normalize(p.text)
    if (pText === '') continue

    if (open.phase === 'awaitingHead' && SECTION_HEAD.test(pText)) {
      const headText = normalize(p.querySelectorAll('a')[0]?.text ?? '')
      const catchMatch = headText.match(SECTION_HEAD_TEXT)
      open.catchline = catchMatch ? catchMatch[1] : ''
      const body = pText.slice(pText.indexOf(headText) + headText.length)
      open.bodyParts.push(body)
      open.phase = 'body'
      continue
    }

    if (open.phase === 'history') {
      open.historyParts.push(pText)
      continue
    }

    if (HISTORY_START.test(pText)) {
      open.phase = 'history'
      open.historyParts.push(pText)
      continue
    }

    open.bodyParts.push(pText)
  }

  if (open && !isEmptyProvisional(open)) sections.push(finalize(open))
  return sections
}
