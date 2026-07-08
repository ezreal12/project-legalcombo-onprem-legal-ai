// The verification pass: parse an answer's citations, check each against the
// registry, excise the fabricated ones, and report whether the answer was left
// ungrounded (a coverage gap). This is the module the orchestrator (TASK-016)
// calls; it accepts a plain answer string so it works against mock answers with
// no dependency on TASK-012's real LLM output.
//
// ZERO LLM CALLS — parse + Set membership + string slicing only. No imports
// from shared/llm anywhere in this directory.

import type {
  CitationRegistry,
  CitationVerificationResult,
  ParsedCitation,
  RemovedCitation,
} from '../../../shared/rag/citationVerification'
import { parseCitations } from './parseCitations'

/**
 * Verify every citation an answer claims against the corpus registry. Absent
 * citations are removed from the text; if the answer cited authorities but none
 * survived, the result is flagged as a coverage gap so the caller can downgrade
 * it rather than present an ungrounded answer.
 */
export function verifyCitations(
  answer: string,
  registry: CitationRegistry,
): CitationVerificationResult {
  const citations = dedupeOverlaps(parseCitations(answer))

  const removed: RemovedCitation[] = []
  let verifiedCount = 0
  for (const citation of citations) {
    if (registry.has(citation)) {
      verifiedCount += 1
    } else {
      removed.push({ kind: citation.kind, raw: citation.raw, span: citation.span })
    }
  }

  const verifiedText = tidy(cut(answer, removed))
  const coverageGap = removed.length > 0 && verifiedCount === 0

  return { verifiedText, removed, coverageGap }
}

/**
 * Drop citations whose span overlaps an already-kept one. Inputs are ascending
 * by start, so keeping the first of any overlapping pair is deterministic and
 * prevents double-excision from corrupting offsets.
 */
function dedupeOverlaps(citations: ParsedCitation[]): ParsedCitation[] {
  const kept: ParsedCitation[] = []
  let lastEnd = -1
  for (const citation of citations) {
    if (citation.span.start >= lastEnd) {
      kept.push(citation)
      lastEnd = citation.span.end
    }
  }
  return kept
}

/**
 * Excise removed spans from the answer, right-to-left so earlier offsets stay
 * valid as later text is cut.
 */
function cut(answer: string, removed: RemovedCitation[]): string {
  let text = answer
  const descending = [...removed].sort((a, b) => b.span.start - a.span.start)
  for (const { span } of descending) {
    text = text.slice(0, span.start) + text.slice(span.end)
  }
  return text
}

/**
 * Repair the punctuation an excised citation leaves behind: empty parens,
 * doubled or space-preceded separators, and collapsed whitespace.
 */
function tidy(text: string): string {
  return text
    .replace(/\(\s*\)/g, '')
    .replace(/([([])\s+/g, '$1')
    .replace(/\s+([,.;:)])/g, '$1')
    .replace(/([,;:])\s*(?=[,.;:])/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;:]+/, '')
    .trim()
}
