// Matter-document citation verification (TASK-022): the private-corpus sibling of
// TASK-015's verifyCitations. Matter documents are the user's OWN material, so
// "does this citation exist in the public corpus?" is meaningless — there is no
// reporter, case name, or statute key. Verification is instead by POSITION
// ANCHOR: the cited (documentId, ordinal) must exist in the selected matter AND
// the quoted text must round-trip (appear) at that position. A fabricated anchor
// or a misquote is scrubbed; if the answer cited matter positions but none
// verified, it is a coverage gap (same downgrade principle as TASK-015).
//
// ZERO LLM CALLS — pure map lookup + whitespace-insensitive substring check.

import type {
  MatterCitation,
  MatterCitationRegistry,
  MatterCitationVerificationResult,
} from '../../../shared/rag/matterCitation'

/**
 * Verify each matter citation against the matter's chunk registry. A citation is
 * kept only when its anchor exists and its quote round-trips at that anchor;
 * otherwise it is removed. `coverageGap` is set when citations were made but
 * none survived, so the caller can downgrade an ungrounded answer.
 */
export function verifyMatterCitations(
  citations: MatterCitation[],
  registry: MatterCitationRegistry,
): MatterCitationVerificationResult {
  const verified: MatterCitation[] = []
  const removed: MatterCitation[] = []

  for (const citation of citations) {
    if (roundTrips(citation, registry)) {
      verified.push(citation)
    } else {
      removed.push(citation)
    }
  }

  const coverageGap = removed.length > 0 && verified.length === 0
  return { verified, removed, coverageGap }
}

/** True iff the anchor exists and the (non-empty) quote appears at that position,
 *  compared whitespace-insensitively so a reflowed quote still matches. */
function roundTrips(citation: MatterCitation, registry: MatterCitationRegistry): boolean {
  const content = registry.lookup(citation.documentId, citation.ordinal)
  if (content === undefined) return false
  const quote = collapseWhitespace(citation.quote)
  if (quote.length === 0) return false
  return collapseWhitespace(content).includes(quote)
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}
