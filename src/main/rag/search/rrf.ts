// Shared reciprocal-rank-fusion (RRF) utility (TASK-022).
//
// combinedRetriever.ts (corpus + matter fan-out) and matterRetriever.ts
// (vector + BM25 legs within one matter) both fuse independently ranked hit
// lists by RANK rather than raw score, because their inputs live on
// incomparable scales (RRF-fused hybrid corpus scores vs. matter-store
// 1/(1+L2distance), or L2 distance vs. bm25()). Rank position is the only
// scale-free quantity both legs share. This module is the one place that
// implements the algorithm so both call sites stay in sync.

/** Standard RRF damping constant — a hit at rank `r` (0-based) contributes
 *  `1 / (RRF_K + r)`. Larger K flattens the rank curve. 60 is the canonical
 *  default (Cormack et al. 2009). */
export const RRF_K = 60

export interface RankFused<T> {
  item: T
  score: number
}

/**
 * Reciprocal-rank-fuse several ranked lists into one, deduplicated by the id
 * `idOf` derives from each item. An item's fused score sums `1/(rrfK + rank)`
 * across every list it appears in; the first-seen item object is kept for a
 * deduplicated id. Output is unordered — callers sort by `score` in whichever
 * direction their own result shape requires (descending "higher is better"
 * score, or a distance derived from it).
 */
export function reciprocalRankFuse<T>(
  lists: ReadonlyArray<ReadonlyArray<T>>,
  idOf: (item: T) => string,
  rrfK: number = RRF_K,
): RankFused<T>[] {
  const scoreById = new Map<string, number>()
  const itemById = new Map<string, T>()

  for (const list of lists) {
    list.forEach((item, rank) => {
      const id = idOf(item)
      scoreById.set(id, (scoreById.get(id) ?? 0) + 1 / (rrfK + rank))
      if (!itemById.has(id)) itemById.set(id, item)
    })
  }

  return [...itemById.keys()].map((id) => ({
    item: itemById.get(id) as T,
    score: scoreById.get(id) as number,
  }))
}
