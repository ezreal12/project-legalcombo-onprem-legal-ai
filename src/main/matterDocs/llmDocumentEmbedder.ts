// Adapts the LLM utility-process embedding mode to the DocumentEmbedder seam the
// matter-document ingestion pipeline depends on. Kept separate from the service
// so ingestion stays testable with a fake embedder (no GGUF/utility process).
//
// The embedding model is loaded LAZILY on the first upload rather than at app
// boot — most sessions never upload a document, and loading it eagerly would
// spend RAM (and startup time) on a model that may never be used.

import type { DocumentEmbedder } from './matterDocumentService'

/** The subset of LlmService this adapter uses. */
export interface EmbeddingCapableLlm {
  loadEmbedding(): Promise<void>
  embed(request: { texts: string[] }): Promise<{ vectors: number[][] }>
}

export function createLlmDocumentEmbedder(llm: EmbeddingCapableLlm): DocumentEmbedder {
  let loaded = false
  return {
    async embed(texts: string[]): Promise<number[][]> {
      if (!loaded) {
        // Only mark loaded AFTER a successful load, so a failed load is retried
        // on the next call rather than leaving embed() permanently broken.
        await llm.loadEmbedding()
        loaded = true
      }
      const { vectors } = await llm.embed({ texts })
      return vectors
    },
  }
}
