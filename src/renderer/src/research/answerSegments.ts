// Pure helper: slice a verified answer into ordered render segments, tagging the
// spans that are clickable citations. Extracted out of AnswerView so the span
// arithmetic (ordering, overlap handling, exact reassembly) is unit-testable
// without a DOM.

import type { ResearchCitation } from '../../../shared/rag/research'

export interface AnswerSegment {
  readonly text: string
  /** The citation when this segment is a clickable citation; null for plain prose. */
  readonly citation: ResearchCitation | null
}

/**
 * Split `text` into alternating plain-prose and citation segments. Citations are
 * emitted in ascending span order; a citation whose span overlaps one already
 * emitted is dropped (verification can leave overlapping parses — e.g. 'Perry'
 * inside 'Ex parte Perry'). Concatenating every segment's text reproduces the
 * original answer exactly, so nothing is lost or duplicated.
 */
export function splitAnswerIntoSegments(
  text: string,
  citations: ResearchCitation[],
): AnswerSegment[] {
  const ordered = [...citations].sort((a, b) => a.span.start - b.span.start)

  const segments: AnswerSegment[] = []
  let cursor = 0
  for (const citation of ordered) {
    const { start, end } = citation.span
    if (start < cursor) continue // overlaps a already-emitted citation → skip
    if (start > cursor) segments.push({ text: text.slice(cursor, start), citation: null })
    segments.push({ text: text.slice(start, end), citation })
    cursor = end
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), citation: null })
  if (segments.length === 0) segments.push({ text, citation: null })

  return segments
}
