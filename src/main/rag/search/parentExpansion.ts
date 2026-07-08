// Parent-child expansion: for every matched *child* chunk (a small retrieval
// unit that never crosses a parent boundary), fetch its whole parent section —
// the answer-context expansion unit — so the answer/citation layer can show the
// full surrounding section, not just the tiny matched slice.
//
// The parent chunks are looked up by id in ONE batched, deduplicated call
// through the injected HitLookup, so N children sharing a parent cost one fetch,
// not N. Pure orchestration over the lookup seam: unit-tested with an in-memory
// fake, no DB.

import type { RetrievalHit } from '../../../shared/rag/retrieval'
import type { HitLookup } from '../../../shared/rag/search'

export interface ExpandedPair {
  hit: RetrievalHit
  /** The hit's parent section, or null for a parent hit / an unresolved parent. */
  parent: RetrievalHit | null
}

/** The parent id to expand for a hit: only a child carries one. */
function parentIdToExpand(hit: RetrievalHit): string | null {
  return hit.level === 'child' ? hit.parentId : null
}

/**
 * Pair each hit with its expanded parent section (null for parent-level hits or
 * unresolved parents), preserving input order. Distinct parent ids are fetched
 * in a single batched lookup.
 */
export async function expandParents(hits: RetrievalHit[], lookup: HitLookup): Promise<ExpandedPair[]> {
  const parentIds = [...new Set(hits.map(parentIdToExpand).filter((id): id is string => id != null))]

  const parentsById = new Map<string, RetrievalHit>()
  if (parentIds.length > 0) {
    for (const parent of await lookup.fetchByIds(parentIds)) parentsById.set(parent.id, parent)
  }

  return hits.map((hit) => {
    const parentId = parentIdToExpand(hit)
    return { hit, parent: parentId != null ? parentsById.get(parentId) ?? null : null }
  })
}
