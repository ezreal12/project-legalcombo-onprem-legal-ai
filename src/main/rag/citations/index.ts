// Citation verification layer (TASK-015). Mechanically checks the citations an
// LLM answer claims against the local corpus index and scrubs the ones that do
// not exist — with ZERO LLM calls (PRD-RSCH-REQ-004, DR-003).

export { buildCitationRegistry } from './citationRegistry'
export { parseCitations } from './parseCitations'
export { verifyCitations } from './verifyCitations'
export { normalizeReporter, normalizeCaseName, normalizeStatuteKey } from './normalize'
export type {
  CitationKind,
  ParsedCitation,
  ReporterCitation,
  CaseNameCitation,
  StatuteCitation,
  RemovedCitation,
  CitationVerificationResult,
  CitationRegistry,
} from '../../../shared/rag/citationVerification'

// Matter-document (private corpus) citation verification (TASK-022): position-
// anchor verification, the user-owned-material sibling of the corpus check above.
export { verifyMatterCitations } from './verifyMatterCitations'
export { buildMatterCitationRegistry } from './matterCitationRegistry'
export { parseMatterCitations } from './parseMatterCitations'
export type {
  MatterCitation,
  MatterCitationRegistry,
  MatterCitationVerificationResult,
} from '../../../shared/rag/matterCitation'
