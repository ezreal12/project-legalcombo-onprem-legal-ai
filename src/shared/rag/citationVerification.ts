// Shared citation-verification contract produced by TASK-015 (citation
// verification layer) and consumed downstream by TASK-016 (answer
// orchestration). PURE TYPES ONLY — no runtime code, safe under
// isolatedModules in both tsconfig projects.
//
// The verification layer mechanically checks every citation an LLM answer
// claims against the local corpus index and scrubs the ones that do not
// exist. It performs ZERO LLM calls — pure string/index matching (PRD-RSCH-
// REQ-004, DR-003). The interface accepts a plain answer string so it can be
// developed and tested against mock answers before TASK-012's real LLM output
// exists.

import type { CharSpan } from './chunk'

// The three citation forms the parser recognizes and the registry indexes.
// - reporter: a reporter citation, e.g. '607 S.W.3d 790'
// - caseName: a case name, e.g. 'Brooks v. State', 'Ex parte Perry'
// - statute:  a statute section, e.g. 'Tex. Penal Code Sec. 2.05'
export type CitationKind = 'reporter' | 'caseName' | 'statute'

interface ParsedCitationBase {
  /** Verbatim text matched in the answer (used for removal). */
  raw: string
  /** Half-open [start, end) span into the answer text (UTF-16 code units). */
  span: CharSpan
  /** Normalized lookup key — what the registry membership check compares. */
  key: string
}

export interface ReporterCitation extends ParsedCitationBase {
  kind: 'reporter'
}

export interface CaseNameCitation extends ParsedCitationBase {
  kind: 'caseName'
}

export interface StatuteCitation extends ParsedCitationBase {
  kind: 'statute'
}

export type ParsedCitation = ReporterCitation | CaseNameCitation | StatuteCitation

// A citation that was scrubbed because it does not exist in the corpus.
export interface RemovedCitation {
  kind: CitationKind
  raw: string
  span: CharSpan
}

export interface CitationVerificationResult {
  /** The answer with unverifiable citations removed and punctuation tidied. */
  verifiedText: string
  /** Citations removed because they were absent from the corpus. */
  removed: RemovedCitation[]
  /**
   * True when the answer cited sources but NONE of them verified — every
   * citation was fabricated. The orchestrator should downgrade such an answer
   * to a coverage gap rather than present an ungrounded response.
   */
  coverageGap: boolean
}

// An in-memory index of the citations that actually exist in the local
// corpus. Built once from chunk metadata (the stable TASK-009/010 contract),
// then queried per parsed citation — no per-citation DB or LLM round-trips.
export interface CitationRegistry {
  has(citation: ParsedCitation): boolean
}
