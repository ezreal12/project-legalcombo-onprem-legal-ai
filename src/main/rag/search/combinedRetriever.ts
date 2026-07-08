// Combining retriever (TASK-022): fan one query out to the public corpus and —
// when the user has selected a matter — that matter's private store, then merge
// the two ranked lists into one. This is the seam that makes "질의 범위: 매터
// 포함" real: no matter selected ⇒ corpus only (the matter store is never even
// consulted, satisfying the AC that unselected queries retrieve only 판례·법령).
//
// Fusion is RECIPROCAL-RANK FUSION BY RANK, never by raw score. The corpus emits
// RRF-fused hybrid scores while a matter hit's score is 1/(1+L2distance); those
// live on incomparable scales, so blending their magnitudes would let one corpus
// arbitrarily dominate. Rank-based RRF compares only each hit's POSITION within
// its own list, which is the scale-free quantity (TASK-022 plan trade-off C).
//
// It is a `Retriever` (drop-in for the TASK-013 orchestrator) and a `HitLookup`.
// Parent-section expansion (`fetchByIds`) delegates to the corpus lookup only:
// matter hits are parent-level with parentId null, so they are never expanded,
// and cross-store id resolution can never leak a matter chunk (TASK-023).

import type { HybridSearchOptions, RetrievalHit, Retriever } from '../../../shared/rag/retrieval'
import type { HitLookup } from '../../../shared/rag/search'

/** Standard RRF damping constant — a hit at rank `r` (0-based) contributes
 *  `1 / (RRF_K + r)`. Larger K flattens the rank curve. 60 is the canonical
 *  default (Cormack et al. 2009), matching the corpus binding's own RRF. */
const RRF_K = 60

export interface CombinedRetrieverOptions {
  /** The public corpus retriever (TASK-010), also used as the parent lookup. */
  corpus: Retriever & HitLookup
  /**
   * The selected matter's retriever, already bound to one matterId (via
   * {@link matterSourceRetriever}). Omit it for a corpus-only query — the matter
   * store is then never searched.
   */
  matter?: Retriever
}

/** Build a combining retriever over the corpus and an optional selected matter. */
export function combinedRetriever(options: CombinedRetrieverOptions): Retriever & HitLookup {
  const { corpus, matter } = options
  return {
    async search(query: string, searchOptions: HybridSearchOptions = {}): Promise<RetrievalHit[]> {
      const lists = await Promise.all([
        corpus.search(query, searchOptions),
        matter ? matter.search(query, searchOptions) : Promise.resolve([]),
      ])
      const fused = fuseByRank(lists)
      return searchOptions.limit != null ? fused.slice(0, searchOptions.limit) : fused
    },
    // Only the corpus expands parents; matter hits are self-contained parents.
    fetchByIds(ids: string[]): Promise<RetrievalHit[]> {
      return corpus.fetchByIds(ids)
    },
  }
}

/**
 * Reciprocal-rank-fuse several ranked hit lists into one, deduplicated by id.
 * A hit's fused score sums `1/(RRF_K + rank)` across every list it appears in;
 * the winning list's hit object is kept (first-seen), with its `score` replaced
 * by the fused value so downstream confidence normalization reflects the merged
 * ranking. Output is sorted by fused score descending.
 */
function fuseByRank(lists: RetrievalHit[][]): RetrievalHit[] {
  const scoreById = new Map<string, number>()
  const hitById = new Map<string, RetrievalHit>()

  for (const list of lists) {
    list.forEach((hit, rank) => {
      scoreById.set(hit.id, (scoreById.get(hit.id) ?? 0) + 1 / (RRF_K + rank))
      if (!hitById.has(hit.id)) hitById.set(hit.id, hit)
    })
  }

  return [...hitById.values()]
    .map((hit) => ({ ...hit, score: scoreById.get(hit.id) as number }))
    .sort((a, b) => b.score - a.score)
}
