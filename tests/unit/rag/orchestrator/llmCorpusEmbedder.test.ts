import { describe, it, expect, vi } from 'vitest'
import {
  createLlmCorpusEmbedder,
  type EmbeddingCapableService,
} from '../../../../src/main/rag/orchestrator/llmCorpusEmbedder'
import type { EmbedRequest, EmbedResult } from '../../../../src/shared/llm/types'

function fakeService(): EmbeddingCapableService & {
  loadEmbedding: ReturnType<typeof vi.fn>
  embed: ReturnType<typeof vi.fn>
} {
  return {
    loadEmbedding: vi.fn().mockResolvedValue(undefined),
    embed: vi.fn(
      async (req: EmbedRequest): Promise<EmbedResult> => ({
        vectors: req.texts.map(() => [0.1, 0.2, 0.3]),
        dimensions: 3,
      }),
    ),
  }
}

describe('createLlmCorpusEmbedder (query-time EmbeddingEngine over LlmService)', () => {
  it('lazily loads the embedding model on the first embed and reuses it thereafter', async () => {
    const service = fakeService()
    const embedder = createLlmCorpusEmbedder(service)

    await embedder.embed({ texts: ['a query'] })
    await embedder.embed({ texts: ['another query'] })

    expect(service.loadEmbedding).toHaveBeenCalledTimes(1)
  })

  it('returns the vectors produced by the underlying embedding service', async () => {
    const service = fakeService()
    const embedder = createLlmCorpusEmbedder(service)

    const result = await embedder.embed({ texts: ['q'] })

    expect(result).toEqual({ vectors: [[0.1, 0.2, 0.3]], dimensions: 3 })
  })

  it('retries the load on the next embed if the first load failed (no permanently-broken state)', async () => {
    const service = fakeService()
    service.loadEmbedding
      .mockRejectedValueOnce(new Error('load failed'))
      .mockResolvedValueOnce(undefined)
    const embedder = createLlmCorpusEmbedder(service)

    await expect(embedder.embed({ texts: ['q'] })).rejects.toThrow('load failed')
    await expect(embedder.embed({ texts: ['q'] })).resolves.toBeDefined()
    expect(service.loadEmbedding).toHaveBeenCalledTimes(2)
  })
})
