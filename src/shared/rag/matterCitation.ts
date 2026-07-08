// Shared contract for TASK-022 matter-document citation verification. PURE TYPES
// ONLY — no runtime code, safe under isolatedModules in both tsconfig projects
// and importable by the renderer.
//
// Matter documents are the user's OWN uploaded material, so "does this citation
// exist in the corpus?" (the TASK-015 caselaw/statute question) does not apply:
// there is no public reporter, case name, or statute key to look up. Instead a
// matter citation is verified by its POSITION ANCHOR — the (documentId, ordinal)
// of an indexed chunk in that matter — plus a round-trip check that the quoted
// text actually appears at that position. This is the "위치앵커 검증" that
// replaces "존재 검증" for user-owned documents (TASK-022 action item 3).

// One position-anchored reference an answer attributes to a matter document.
export interface MatterCitation {
  /** The matter document the answer is citing. */
  documentId: string
  /** The chunk ordinal within that document (the position anchor). */
  ordinal: number
  /** The verbatim text the answer attributes to this position. */
  quote: string
}

// An in-memory index of every indexed chunk in ONE matter, keyed by its
// position anchor. Built once from the matter's stored chunks, then queried per
// citation — no per-citation DB round-trips. Verification checks against the
// WHOLE matter's chunk set (not just the retrieved context) so an anchor that is
// real but was never retrieved is still caught (TASK-022 plan trade-off D).
export interface MatterCitationRegistry {
  /** The verbatim chunk content stored at (documentId, ordinal), or undefined
   *  when no such position exists in this matter. */
  lookup(documentId: string, ordinal: number): string | undefined
}

// The verification result for a set of matter citations, mirroring TASK-015's
// scrub/coverage-gap semantics.
export interface MatterCitationVerificationResult {
  /** Citations whose anchor exists AND whose quote round-trips at that anchor. */
  verified: MatterCitation[]
  /** Citations scrubbed because the anchor is absent OR the quote does not
   *  round-trip at that position. */
  removed: MatterCitation[]
  /**
   * True when the answer cited matter positions but NONE verified — every
   * anchor was fabricated or misquoted. The orchestrator should downgrade such
   * an answer to a coverage gap rather than present an ungrounded response
   * (same principle as TASK-015's `coverageGap`).
   */
  coverageGap: boolean
}
