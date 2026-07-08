// Shared per-kind key extraction for chunk metadata, used by both the
// citation registry (verification — TASK-009/010) and the citation-source
// resolver (orchestrator — TASK-016). Both folds must stay in lockstep: if
// a chunk contributes a key to the registry's "this citation exists" check,
// it must contribute the SAME key to the resolver's "click this citation to
// see its source" lookup, or citation resolution would silently diverge from
// citation verification. Centralizing the branching/normalization here makes
// that guarantee structural instead of a convention two files have to honor
// independently.

import type { ChunkMetadata } from '../../../shared/rag/chunk'
import { normalizeReporter, normalizeCaseName, normalizeStatuteKey } from './normalize'

export type CitationKeyKind = 'reporter' | 'caseName' | 'statute'

export interface CitationKeyEntry {
  readonly kind: CitationKeyKind
  readonly key: string
}

/**
 * Enumerate the normalized citation keys a chunk's metadata contributes:
 * one reporter key per entry in `citations[]`, a case-name key for caselaw
 * chunks, and a statute key when both a code and section number are present.
 */
export function citationKeysForMetadata(meta: ChunkMetadata): CitationKeyEntry[] {
  const entries: CitationKeyEntry[] = []

  for (const citation of meta.citations) {
    entries.push({ kind: 'reporter', key: normalizeReporter(citation) })
  }
  if (meta.corpusType === 'caselaw') {
    entries.push({ kind: 'caseName', key: normalizeCaseName(meta.documentTitle) })
  }
  if (meta.corpusType === 'statute' && meta.structure && meta.sectionNumber) {
    entries.push({
      kind: 'statute',
      key: normalizeStatuteKey(meta.structure.codeName, meta.sectionNumber),
    })
  }

  return entries
}
