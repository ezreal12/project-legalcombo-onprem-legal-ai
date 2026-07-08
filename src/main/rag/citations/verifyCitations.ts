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
  RemovedCitation,
} from '../../../shared/rag/citationVerification'
import { parseCitations } from './parseCitations'

/**
 * Verify every citation an answer claims against the corpus registry. Absent
 * citations are removed from the text; if the answer cited authorities but none
 * survived, the result is flagged as a coverage gap so the caller can downgrade
 * it rather than present an ungrounded answer.
 *
 * Every parsed citation is membership-checked independently — a fabricated
 * citation is removed even when its span overlaps a verified one (two
 * overlapping regex matches over the same text are not mutually exclusive:
 * each is judged on its own merits against the registry). When a fabricated
 * span overlaps a verified one, only the non-overlapping portion is excised
 * (see `clipAgainstVerified`) so the verified citation's own text is never
 * corrupted (AC2).
 */
export function verifyCitations(
  answer: string,
  registry: CitationRegistry,
): CitationVerificationResult {
  const citations = parseCitations(answer)

  const removed: RemovedCitation[] = []
  const verifiedSpans: { start: number; end: number }[] = []
  let verifiedCount = 0
  for (const citation of citations) {
    if (registry.has(citation)) {
      verifiedCount += 1
      verifiedSpans.push({ start: citation.span.start, end: citation.span.end })
    } else {
      removed.push({ kind: citation.kind, raw: citation.raw, span: citation.span })
    }
  }

  const verifiedText = tidy(cut(answer, removed, verifiedSpans))
  const coverageGap = removed.length > 0 && verifiedCount === 0

  return { verifiedText, removed, coverageGap }
}

/**
 * Excise removed spans from the answer in a single forward pass: merge the
 * (possibly overlapping) removed spans into disjoint ranges, clip each range
 * so it never eats into a verified citation's span (a fabricated citation's
 * parsed span can overlap a genuinely-verified one — e.g. 'Perry v.
 * FakeCase' overlapping 'Ex parte Perry' — and only the non-overlapping
 * portion of the fabricated span may be removed, per AC2), then walk the
 * string once, keeping the text between ranges. O((answerLength + removed +
 * verified) log(removed + verified)) instead of the O(answerLength *
 * removed) full-string slice-and-copy the naive per-removal loop does —
 * important because `removed` is sized by untrusted LLM answer content.
 */
function cut(
  answer: string,
  removed: RemovedCitation[],
  verifiedSpans: { start: number; end: number }[],
): string {
  if (removed.length === 0) return answer

  const sorted = [...removed].sort((a, b) => a.span.start - b.span.start)
  const merged: { start: number; end: number }[] = []
  for (const { span } of sorted) {
    const last = merged[merged.length - 1]
    if (last && span.start <= last.end) {
      last.end = Math.max(last.end, span.end)
    } else {
      merged.push({ start: span.start, end: span.end })
    }
  }

  const clipped = clipAgainstVerified(merged, verifiedSpans)

  const parts: string[] = []
  let cursor = 0
  for (const range of clipped) {
    parts.push(answer.slice(cursor, range.start))
    cursor = range.end
  }
  parts.push(answer.slice(cursor))
  return parts.join('')
}

/**
 * Subtract every verified span from each candidate removal range, so a
 * fabricated citation's excision never deletes characters that belong to a
 * verified one. Both inputs are sorted by start and disjoint within
 * themselves, so this is a single linear merge-sweep, not a nested loop.
 */
function clipAgainstVerified(
  ranges: { start: number; end: number }[],
  verifiedSpans: { start: number; end: number }[],
): { start: number; end: number }[] {
  if (verifiedSpans.length === 0) return ranges

  const verified = [...verifiedSpans].sort((a, b) => a.start - b.start)
  const result: { start: number; end: number }[] = []

  // Two-pointer sweep: both `ranges` and `verified` are sorted and each is
  // internally disjoint, so `vIndex` only ever advances forward across the
  // whole outer loop — O(ranges + verified) total, not O(ranges * verified).
  let vIndex = 0
  for (const range of ranges) {
    const end = range.end
    let segmentStart = range.start

    while (vIndex < verified.length && verified[vIndex].end <= segmentStart) {
      vIndex += 1
    }

    let cursor = vIndex
    while (cursor < verified.length && verified[cursor].start < end && segmentStart < end) {
      const v = verified[cursor]
      if (v.start > segmentStart) {
        result.push({ start: segmentStart, end: Math.min(v.start, end) })
      }
      segmentStart = Math.max(segmentStart, v.end)
      if (v.end <= end) {
        cursor += 1
        vIndex = cursor
      } else {
        break
      }
    }
    if (segmentStart < end) {
      result.push({ start: segmentStart, end })
    }
  }

  return result
}

/**
 * Repair the punctuation an excised citation leaves behind: empty parens,
 * doubled or space-preceded separators, and collapsed whitespace.
 *
 * The whitespace collapse runs FIRST, ahead of every other pattern. Any
 * pattern that pairs a `\s+`/`\s*` quantifier with a required trailing
 * literal (e.g. the old `\s+([,.;:)])`) is polynomial-time on a long
 * contiguous whitespace run that never resolves into a match: the engine
 * backtracks the quantifier one character at a time at every position in
 * the run (CWE-1333). Collapsing whitespace to a single space up front
 * bounds every later quantifier to at most one character, so no pattern
 * below can backtrack more than O(1) regardless of input size. This text is
 * untrusted LLM answer content, so that bound matters even when there are
 * zero citations to excise.
 */
function tidy(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\(\s*\)/g, '')
    .replace(/([([]) /g, '$1')
    .replace(/ ([,.;:)])/g, '$1')
    .replace(/([,;:])\s*(?=[,.;:])/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;:]+/, '')
    .trim()
}
