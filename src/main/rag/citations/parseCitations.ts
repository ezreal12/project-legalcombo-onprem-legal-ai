// Regex extraction of the citations an answer claims, with exact character
// spans so the verifier can excise fabricated ones without disturbing the
// rest of the prose. Precision is prioritized over recall: a pattern that
// would fire on ordinary prose is worse than one that misses an exotic
// citation form, because a false match risks scrubbing real text.
//
// PURE STRING PARSING. No LLM, no I/O, no imports from shared/llm.

import type {
  ParsedCitation,
  ReporterCitation,
  StatuteCitation,
} from '../../../shared/rag/citationVerification'
import { normalizeReporter, normalizeCaseName, normalizeStatuteKey } from './normalize'

// A party name: a capitalized token, optionally continued by more capitalized
// tokens or lowercase legal connectors ('of', 'the', 'and', ...). Anchored on
// a capital so it cannot start mid-sentence on a lowercase word.
const PARTY = String.raw`[A-Z][A-Za-z.'&\-]*(?:\s+(?:of|the|and|for|de|van|von|el|&)\s+[A-Z][A-Za-z.'&\-]*|\s+[A-Z][A-Za-z.'&\-]*)*`

// Capitalized words that commonly precede a case name at a sentence/clause
// start (regex greedily absorbs them into the first party). Trimming them is
// what prevents 'See Brooks v. State' from being read as a party literally
// named 'See Brooks' — which would fail to match the corpus and wrongly scrub
// a real citation.
const LEAD_STOPWORDS = new Set([
  'see', 'in', 'the', 'a', 'an', 'but', 'and', 'under', 'as', 'compare', 'cf',
  'accord', 'also', 'here', 'thus', 'because', 'when', 'where', 'while', 'after',
  'before', 'per', 'of', 'for', 'to', 'from', 'held', 'that', 'this', 'both',
  'citing', 'quoting', 'following', 'e.g', 'id',
])

// Reporter: <volume> <abbrev groups each ending in '.'> [series like 3d] <page>.
// Requiring a period in every abbreviation group is what keeps 'Main Street 20'
// out (Street has no trailing period inside the citation).
const REPORTER = /\b\d+\s+(?:[A-Z][A-Za-z]*\.\s?)+(?:\d[a-z]{1,2}\s+)?\d+\b/g

const CASE_V = new RegExp(String.raw`\b${PARTY}\s+vs?\.?\s+${PARTY}`, 'g')
const CASE_EX_PARTE = new RegExp(String.raw`\bEx parte\s+${PARTY}`, 'g')
const CASE_IN_RE = new RegExp(String.raw`\bIn re\s+${PARTY}`, 'g')

// A statute code name, e.g. 'Penal Code', 'Civil Practice and Remedies Code'.
// Optional Texas jurisdiction prefix, one or more capitalized words (lowercase
// 'and'/'of' connectors allowed), ending on the literal 'Code'.
const CODE = String.raw`(?:Tex(?:as|\.)?\s+)?[A-Z][a-z]+(?:\s+(?:[A-Z][a-z]+|and|of))*\s+Code\b`
const SECTION = String.raw`\d+(?:\.\d+)*(?:\([A-Za-z0-9]+\))*`
const SEC_WORD = String.raw`(?:§|Sec(?:tion|\.)?|section)`

// Ordering A: "<Code> Sec. <n>"; Ordering B: "Section <n> of the <Code>".
const STATUTE_CODE_FIRST = new RegExp(String.raw`\b(${CODE})\s+${SEC_WORD}\s*(${SECTION})`, 'g')
const STATUTE_SEC_FIRST = new RegExp(
  String.raw`\b${SEC_WORD}\s*(${SECTION})\s+of\s+the\s+(${CODE})`,
  'g',
)

function collect(text: string): ParsedCitation[] {
  const out: ParsedCitation[] = []

  for (const m of text.matchAll(REPORTER)) {
    const raw = m[0]
    const citation: ReporterCitation = {
      kind: 'reporter',
      raw,
      span: { start: m.index!, end: m.index! + raw.length },
      key: normalizeReporter(raw),
    }
    out.push(citation)
  }

  for (const m of text.matchAll(CASE_V)) {
    const { raw, start } = trimLeadingStopwords(m[0], m.index!)
    out.push({
      kind: 'caseName',
      raw,
      span: { start, end: start + raw.length },
      key: normalizeCaseName(raw),
    })
  }

  for (const re of [CASE_EX_PARTE, CASE_IN_RE]) {
    for (const m of text.matchAll(re)) {
      const raw = m[0]
      out.push({
        kind: 'caseName',
        raw,
        span: { start: m.index!, end: m.index! + raw.length },
        key: normalizeCaseName(raw),
      })
    }
  }

  for (const m of text.matchAll(STATUTE_CODE_FIRST)) {
    out.push(statuteCitation(m[0], m.index!, m[1], m[2]))
  }
  for (const m of text.matchAll(STATUTE_SEC_FIRST)) {
    out.push(statuteCitation(m[0], m.index!, m[2], m[1]))
  }

  return out
}

/**
 * Drop leading prose words the greedy first-party regex absorbed (e.g. the
 * 'See' in 'See Brooks v. State'), advancing the span start accordingly.
 * Never strips the final word before ' v.' — a one-word first party is left
 * intact even if it happens to be a stopword.
 */
function trimLeadingStopwords(raw: string, start: number): { raw: string; start: number } {
  let text = raw
  let offset = start
  let space = text.indexOf(' ')
  while (space > 0 && LEAD_STOPWORDS.has(text.slice(0, space).toLowerCase())) {
    offset += space + 1
    text = text.slice(space + 1)
    space = text.indexOf(' ')
  }
  return { raw: text, start: offset }
}

function statuteCitation(
  raw: string,
  start: number,
  codeName: string,
  section: string,
): StatuteCitation {
  return {
    kind: 'statute',
    raw,
    span: { start, end: start + raw.length },
    key: normalizeStatuteKey(codeName, section),
  }
}

/**
 * Extract every citation the answer text claims, in ascending span order.
 * Overlapping matches (e.g. a case name whose party name is also captured by
 * another pattern) are left to the caller to reconcile during removal.
 */
export function parseCitations(text: string): ParsedCitation[] {
  return collect(text).sort((a, b) => a.span.start - b.span.start)
}
