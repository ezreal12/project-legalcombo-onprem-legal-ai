// The TASK-013 search orchestrator: the higher-level query pipeline that sits ON
// TOP of TASK-010's hybrid `Retriever` (LanceDB vector + BM25, RRF-fused). It
// never re-implements hybrid search — it composes it:
//
//   retriever.search  → reranker.rerank → parent-section expansion
//                     → confidence normalization + scope extraction
//
// Every stage is an injected seam so the whole flow is unit-testable with fakes
// and drops the real CorpusRetriever (which is both a `Retriever` and a
// `HitLookup`) in at the edges. § 12 AR-001: the reranker defaults to the
// identity passthrough (bge-reranker stays DISABLED); the seam only exists so a
// future A/B test can enable it without touching this pipeline.

import type { HybridSearchOptions, Retriever } from '../../../shared/rag/retrieval'
import type { ExpandedHit, HitLookup, OrchestratedSearchResult, Reranker } from '../../../shared/rag/search'
import { maxNormalizeConfidence } from './confidence'
import { identityReranker } from './identityReranker'
import { expandParents } from './parentExpansion'
import { extractSearchScope } from './searchScope'

export interface SearchOrchestratorOptions {
  /** The hybrid retriever (TASK-010 CorpusRetriever, or any `Retriever`). */
  retriever: Retriever
  /** Get-by-id lookup used to fetch parent sections for expansion. */
  lookup: HitLookup
  /** Reranker seam; defaults to the identity passthrough (AR-001: disabled). */
  reranker?: Reranker
  /**
   * Resolves the corpus data as-of date for the UI scope banner — the live
   * index pointer's build date, NOT any per-hit effectiveDate. Defaults to a
   * provider yielding null.
   */
  corpusAsOfDate?: () => Promise<string | null>
}

export class SearchOrchestrator {
  private readonly reranker: Reranker
  private readonly corpusAsOfDate: () => Promise<string | null>

  constructor(private readonly options: SearchOrchestratorOptions) {
    this.reranker = options.reranker ?? identityReranker
    this.corpusAsOfDate = options.corpusAsOfDate ?? (async () => null)
  }

  async search(query: string, options: HybridSearchOptions = {}): Promise<OrchestratedSearchResult> {
    const retrieved = await this.options.retriever.search(query, options)
    const ranked = await this.reranker.rerank(query, retrieved)

    const pairs = await expandParents(ranked, this.options.lookup)
    const confidences = maxNormalizeConfidence(ranked.map((h) => h.score))

    const hits: ExpandedHit[] = pairs.map((pair, i) => ({
      ...pair.hit,
      confidence: confidences[i],
      parent: pair.parent,
    }))

    const scope = extractSearchScope(ranked, await this.corpusAsOfDate())
    return { hits, scope }
  }
}
