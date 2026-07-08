// The default reranker: a no-op passthrough.
//
// § 12 AR-001 keeps the cross-encoder (bge-reranker) DISABLED by default — it is
// a future A/B-test candidate, not the shipped path. The orchestrator always
// runs a reranker through the `Reranker` seam so the bge implementation can drop
// in later without touching the pipeline; until then this identity reranker
// leaves the hybrid RRF ordering exactly as the retriever produced it.

import type { Reranker } from '../../../shared/rag/search'

export const identityReranker: Reranker = {
  async rerank(_query, hits) {
    return hits
  },
}
