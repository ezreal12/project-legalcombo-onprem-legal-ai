// Regex extraction of matter-document citations an answer claims (TASK-022):
// the parse half of the pipeline whose verify half is verifyMatterCitations.
// Mirrors parseCitations.ts's role for the public-corpus pipeline (TASK-015):
// PURE STRING PARSING, no LLM, no I/O.
//
// INLINE CITATION CONVENTION (TASK-022): a matter position-anchor citation is
// expressed in answer text as a bracketed tag:
//
//   [[MATTER:<documentId>#<ordinal>: "<quote>"]]
//
// e.g. `...the deadline is 30 days [[MATTER:doc-1#4: "delivery deadline is
// 30 days from signing"]].` The prompt that instructs the LLM to emit this
// tag, and the step that strips/renders it out of the final answer text
// shown to the user, are the live-answer IPC pipeline's job (TASK-016) — this
// module only recognizes the tag if the LLM (or a test) produces it.
//
// A malformed tag (missing the ordinal, unterminated quote, etc.) is simply
// not matched — precision over recall, consistent with parseCitations.ts.

import type { MatterCitation } from '../../../shared/rag/matterCitation'

const MATTER_CITATION_TAG = /\[\[MATTER:([\w-]+)#(\d+):\s*"([^"]*)"\]\]/g

/** Extract every matter-document citation tag from `text`, in the order they
 *  appear. Unrecognized/malformed tags are silently skipped. */
export function parseMatterCitations(text: string): MatterCitation[] {
  const out: MatterCitation[] = []
  for (const m of text.matchAll(MATTER_CITATION_TAG)) {
    const [, documentId, ordinalRaw, quote] = m
    out.push({ documentId, ordinal: Number(ordinalRaw), quote })
  }
  return out
}
