// Pure mapping from a verified answer's citations to clickable local sources
// (TASK-016). Parses the citations the answer claims (TASK-015 parser), then
// resolves each to the in-memory retrieved hit it came from — using the SAME
// per-kind normalization the citation registry uses, so keys line up exactly.
//
// The resolved `sourceText` is taken straight from the retrieved hit held in
// memory, so a citation click renders local source text with ZERO network or IPC
// round-trip (PRD-RSCH-REQ-003). This function performs no I/O of any kind.

import type { ResearchCitation } from '../../../shared/rag/research'
import type { ExpandedHit } from '../../../shared/rag/search'
import type { ParsedCitation } from '../../../shared/rag/citationVerification'
import { parseCitations } from '../citations/parseCitations'
import { normalizeReporter, normalizeCaseName, normalizeStatuteKey } from '../citations/normalize'

/**
 * Build the clickable citation sources for an answer. Only citations that
 * resolve to a retrieved hit are returned — fabricated ones have already been
 * scrubbed by verification, and any leftover unresolved citation is dropped
 * rather than shown without a source. `sourceText` is the expanded parent
 * section when available (the answer-context unit), else the matched child text.
 */
export function buildCitationSources(verifiedText: string, hits: ExpandedHit[]): ResearchCitation[] {
  const byKind = indexHits(hits)

  const sources: ResearchCitation[] = []
  for (const citation of parseCitations(verifiedText)) {
    const hit = resolveHit(citation, byKind)
    if (!hit) continue
    sources.push({
      label: citation.raw,
      span: citation.span,
      anchorLabel: hit.metadata.anchorLabel,
      documentTitle: hit.metadata.documentTitle,
      sourceText: hit.parent?.text ?? hit.text,
      ...(hit.metadata.sourceUrl !== undefined ? { sourceUrl: hit.metadata.sourceUrl } : {}),
    })
  }
  return sources
}

interface HitIndex {
  readonly reporters: Map<string, ExpandedHit>
  readonly caseNames: Map<string, ExpandedHit>
  readonly statutes: Map<string, ExpandedHit>
}

/** Fold hits into per-kind key→hit maps mirroring `buildCitationRegistry`. */
function indexHits(hits: ExpandedHit[]): HitIndex {
  const reporters = new Map<string, ExpandedHit>()
  const caseNames = new Map<string, ExpandedHit>()
  const statutes = new Map<string, ExpandedHit>()

  for (const hit of hits) {
    const meta = hit.metadata
    for (const citation of meta.citations) reporters.set(normalizeReporter(citation), hit)
    if (meta.corpusType === 'caselaw') caseNames.set(normalizeCaseName(meta.documentTitle), hit)
    if (meta.corpusType === 'statute' && meta.structure && meta.sectionNumber) {
      statutes.set(normalizeStatuteKey(meta.structure.codeName, meta.sectionNumber), hit)
    }
  }
  return { reporters, caseNames, statutes }
}

function resolveHit(citation: ParsedCitation, index: HitIndex): ExpandedHit | undefined {
  switch (citation.kind) {
    case 'reporter':
      return index.reporters.get(citation.key)
    case 'caseName':
      return index.caseNames.get(citation.key)
    case 'statute':
      return index.statutes.get(citation.key)
  }
}
