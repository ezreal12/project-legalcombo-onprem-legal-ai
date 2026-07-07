// Legal-aware sentence splitter. Splits on terminal punctuation (. ? !) but
// SUPPRESSES breaks that fall inside legal abbreviations and citations
// (v., No., Tex. Crim. App., U.S., S.W.2d, Id., e.g., single initials, ...),
// so a sentence is never cut mid-citation. Returns offsets into the input
// string, so the caller can pack sentences into chunks with exact char anchors.
//
// Two structural guards do most of the work:
//   1. A boundary requires whitespace (or end-of-input) AFTER the punctuation,
//      which alone keeps decimals ("3.5") and glued tokens ("S.W.3d") intact.
//   2. The next sentence must begin with a "starter" (capital / digit / opening
//      quote), matching how legal prose capitalizes sentence starts.
// The abbreviation set below handles the remaining case: an abbreviation that
// IS followed by whitespace + a starter (e.g. "Smith v. Jones", "No. 4 at 12").

export interface Sentence {
  start: number
  end: number
  text: string
}

// Abbreviations that legitimately end with a period mid-sentence. Compared
// against the lowercased token (including its internal/trailing dots) ending at
// the candidate break, so "u.s." matches "U.S." but the plain word "us." does
// not. Single-letter initials (e.g. "E." in "Robert E. Lee") are handled
// separately by pattern.
const ABBREVIATIONS = new Set([
  'v.', 'no.', 'nos.', 'vol.', 'pp.', 'p.', 'ch.', 'sec.', 'art.', 'ex.',
  'tex.', 'crim.', 'app.', 'ct.', 'civ.', 'cir.', 'dist.', 'sup.', 'rev.',
  'stat.', 'ann.', 'u.s.', 's.w.', 'n.e.', 'n.w.', 'so.', 'f.', 'id.', 'cf.',
  'e.g.', 'i.e.', 'viz.', 'etc.', 'mr.', 'mrs.', 'ms.', 'dr.', 'jr.', 'sr.',
  'st.', 'co.', 'corp.', 'inc.', 'l.l.c.', 'no',
])

const CLOSERS = '"\')]'

function isWhitespace(ch: string): boolean {
  return /\s/.test(ch)
}

// A sentence may begin with a capital letter, a digit, or an opening quote/paren.
function isStarter(ch: string): boolean {
  return /[A-Z0-9"'([]/.test(ch)
}

function skipWhitespace(text: string, from: number): number {
  let p = from
  while (p < text.length && isWhitespace(text[p])) p++
  return p
}

// Is the period at index `dot` part of an abbreviation rather than a real
// sentence end? Examines the maximal [A-Za-z.] token ending at the period.
function isAbbreviation(text: string, dot: number): boolean {
  let start = dot
  while (start > 0 && /[A-Za-z.]/.test(text[start - 1])) start--
  const token = text.slice(start, dot + 1).toLowerCase()
  if (ABBREVIATIONS.has(token)) return true
  // Single-letter initial, e.g. "E." or the "S." in "S.W.3d".
  return /^[a-z]\.$/.test(token)
}

export function splitSentences(text: string): Sentence[] {
  const sentences: Sentence[] = []
  const len = text.length
  let start = skipWhitespace(text, 0)
  let i = start

  while (i < len) {
    const ch = text[i]
    if (ch === '.' || ch === '?' || ch === '!') {
      // Absorb trailing closing quotes/brackets into the sentence.
      let k = i
      while (k + 1 < len && CLOSERS.includes(text[k + 1])) k++
      const after = k + 1
      const followedByBreak = after >= len || isWhitespace(text[after])

      if (followedByBreak && !(ch === '.' && isAbbreviation(text, i))) {
        const nextStart = skipWhitespace(text, after)
        const realEnd = after >= len || nextStart >= len || isStarter(text[nextStart])
        if (realEnd) {
          sentences.push({ start, end: after, text: text.slice(start, after) })
          start = nextStart
          i = nextStart
          continue
        }
      }
    }
    i++
  }

  // Trailing fragment with no terminal punctuation.
  let end = len
  while (end > start && isWhitespace(text[end - 1])) end--
  if (end > start) {
    sentences.push({ start, end, text: text.slice(start, end) })
  }

  return sentences
}
