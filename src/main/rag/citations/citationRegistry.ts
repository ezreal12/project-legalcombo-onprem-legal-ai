// Builds the in-memory CitationRegistry from chunk metadata (the stable
// TASK-009/010 contract). Three normalized Sets — one per citation kind — give
// O(1) exact membership checks with no per-citation DB query and, structurally,
// no LLM involvement. The orchestrator (TASK-016) feeds this the metadata of
// the corpus it searched; tests feed it hand-written metadata.
//
// No imports from shared/llm. Pure data → data.

import type { ChunkMetadata } from '../../../shared/rag/chunk'
import type {
  CitationRegistry,
  ParsedCitation,
} from '../../../shared/rag/citationVerification'
import { normalizeReporter, normalizeCaseName, normalizeStatuteKey } from './normalize'

/**
 * Fold corpus chunk metadata into a CitationRegistry. Reporter citations come
 * from every chunk's `citations[]`; case names from caselaw `documentTitle`;
 * statute keys from statute `structure.codeName` + `sectionNumber`.
 */
export function buildCitationRegistry(source: Iterable<ChunkMetadata>): CitationRegistry {
  const reporters = new Set<string>()
  const caseNames = new Set<string>()
  const statutes = new Set<string>()

  for (const meta of source) {
    for (const citation of meta.citations) {
      reporters.add(normalizeReporter(citation))
    }
    if (meta.corpusType === 'caselaw') {
      caseNames.add(normalizeCaseName(meta.documentTitle))
    }
    if (meta.corpusType === 'statute' && meta.structure && meta.sectionNumber) {
      statutes.add(normalizeStatuteKey(meta.structure.codeName, meta.sectionNumber))
    }
  }

  return {
    has(citation: ParsedCitation): boolean {
      switch (citation.kind) {
        case 'reporter':
          return reporters.has(citation.key)
        case 'caseName':
          return caseNames.has(citation.key)
        case 'statute':
          return statutes.has(citation.key)
      }
    },
  }
}
