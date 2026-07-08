// Shared contract for the TASK-013 search orchestrator: the higher-level layer
// that sits ON TOP of TASK-010's hybrid `Retriever`. It adds parent-child
// context expansion, a (default-off) reranker seam, display-only confidence,
// and search-scope extraction for the UI banner. PURE TYPES ONLY — no runtime
// code, safe under isolatedModules in both tsconfig projects and importable by
// the renderer.

import type { RetrievalHit } from './retrieval'

// Search-scope metadata for the UI banner (관할권 / 법원심급 / 데이터 기준일):
// what the returned results actually span, so the user can see the boundary of
// the answer. Display-only.
export interface SearchScope {
  /** Distinct jurisdiction tags across the hits, e.g. ['us-tx']. */
  jurisdictions: string[]
  /** Distinct court tags across the (caselaw) hits, e.g. ['texcrimapp']. */
  courts: string[]
  /**
   * The corpus data as-of date — read from the live index pointer (when the
   * indexed corpus snapshot was built), NOT any per-hit `effectiveDate` (a
   * statute's own effective date is a different concept). null when unknown.
   */
  asOfDate: string | null
}

// One retrieval hit augmented for answer/citation display: a display-only
// confidence plus its expanded parent-section context.
export interface ExpandedHit extends RetrievalHit {
  /**
   * Max-normalized [0,1] display confidence relative to the top hit. NOT a
   * probability — see confidence.ts.
   */
  confidence: number
  /**
   * The matched child's full parent section, resolved for answer context. Set
   * only when this hit is a `child` whose parent was found; null for a `parent`
   * hit (already the expansion unit) or when the parent could not be resolved.
   */
  parent: RetrievalHit | null
}

// The orchestrator's result: expanded, confidence-scored hits plus the scope
// banner metadata describing what they span.
export interface OrchestratedSearchResult {
  hits: ExpandedHit[]
  scope: SearchScope
}

// Reranker integration seam (§12 AR-001). Kept as an interface so a future
// bge-reranker can be A/B tested, but the default wiring is the identity
// passthrough — the reranker stays DISABLED by default.
export interface Reranker {
  rerank(query: string, hits: RetrievalHit[]): Promise<RetrievalHit[]>
}

// Get-by-id lookup used for parent-section expansion: fetch specific chunks
// (parents of matched children) by id. Order is not guaranteed. Implemented by
// the corpus retriever on top of the LanceDB binding.
export interface HitLookup {
  fetchByIds(ids: string[]): Promise<RetrievalHit[]>
}
