// Search-scope extraction for the UI banner (§ TASK-013 AC: results must carry
// 관할권 / 법원 / 기준일 metadata). Pure: it folds the returned hits into the
// distinct jurisdictions and courts they span, and carries through the corpus
// as-of date resolved from the live index pointer by the orchestrator.

import type { RetrievalHit } from '../../../shared/rag/retrieval'
import type { SearchScope } from '../../../shared/rag/search'

/** Distinct values in first-seen order (stable, dedup-preserving). */
function distinctInOrder(values: Array<string | undefined | null>): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    if (value == null || seen.has(value)) continue
    seen.add(value)
    out.push(value)
  }
  return out
}

/**
 * Fold the hits into the scope banner: the jurisdictions and courts they span,
 * plus the corpus data as-of date (supplied by the caller from the index
 * pointer — NOT a per-hit effectiveDate).
 *
 * Matter hits (corpusType 'matter', TASK-022) are excluded from the
 * jurisdiction/court computation: a matter document is the user's own
 * material and its metadata (jurisdiction: '', no court) is not
 * jurisdictional, so it must not leak an empty-string chip into the banner.
 */
export function extractSearchScope(hits: RetrievalHit[], asOfDate: string | null): SearchScope {
  const jurisdictionalHits = hits.filter((h) => h.metadata.corpusType !== 'matter')
  return {
    jurisdictions: distinctInOrder(jurisdictionalHits.map((h) => h.metadata.jurisdiction)),
    courts: distinctInOrder(jurisdictionalHits.map((h) => h.metadata.court)),
    asOfDate,
  }
}
