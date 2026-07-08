// Adapts the main-side LlmService to the CorpusRetriever's EmbeddingEngine seam
// for query-time embedding. The retriever calls `embed({texts})` directly (no
// explicit load), so this adapter lazily loads the embedding model on the first
// query and reuses it. A failed load is NOT cached, so the next query retries
// rather than leaving embedding permanently broken. Main-only wiring.

import type { BuildTarget, EmbeddingEngine, EmbedRequest, EmbedResult } from '../../../shared/llm/types'

/** The subset of LlmService this adapter uses. */
export interface EmbeddingCapableService {
  loadEmbedding(): Promise<void>
  embed(request: EmbedRequest): Promise<EmbedResult>
}

export function createLlmCorpusEmbedder(llm: EmbeddingCapableService): EmbeddingEngine {
  let loaded = false

  const ensureLoaded = async (): Promise<void> => {
    if (loaded) return
    await llm.loadEmbedding() // throws → `loaded` stays false → next embed retries
    loaded = true
  }

  return {
    async load(_options: { modelPath: string; buildTarget: BuildTarget }): Promise<void> {
      await ensureLoaded()
    },
    async embed(request: EmbedRequest): Promise<EmbedResult> {
      await ensureLoaded()
      return llm.embed(request)
    },
    async unload(): Promise<void> {
      loaded = false
    },
  }
}
