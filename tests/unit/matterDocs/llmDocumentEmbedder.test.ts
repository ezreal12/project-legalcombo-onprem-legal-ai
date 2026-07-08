import { describe, it, expect, vi } from 'vitest'
import { createLlmDocumentEmbedder } from '../../../src/main/matterDocs/llmDocumentEmbedder'

function fakeLlm() {
  return {
    loadEmbedding: vi.fn(async () => {}),
    embed: vi.fn(async ({ texts }: { texts: string[] }) => ({
      vectors: texts.map(() => [1, 2, 3]),
      dimensions: 3,
    })),
  }
}

describe('createLlmDocumentEmbedder', () => {
  it('loads the embedding model once, lazily, before the first embed', async () => {
    const llm = fakeLlm()
    const embedder = createLlmDocumentEmbedder(llm)

    const first = await embedder.embed(['a', 'b'])
    expect(first).toEqual([
      [1, 2, 3],
      [1, 2, 3],
    ])
    expect(llm.loadEmbedding).toHaveBeenCalledTimes(1)
    expect(llm.embed).toHaveBeenCalledWith({ texts: ['a', 'b'] })

    await embedder.embed(['c'])
    // The model is not reloaded on subsequent calls.
    expect(llm.loadEmbedding).toHaveBeenCalledTimes(1)
  })

  it('does not mark the model loaded if loading fails (retries next call)', async () => {
    const llm = fakeLlm()
    llm.loadEmbedding.mockRejectedValueOnce(new Error('load failed'))
    const embedder = createLlmDocumentEmbedder(llm)

    await expect(embedder.embed(['a'])).rejects.toThrow('load failed')
    // A later call retries the load rather than assuming it succeeded.
    await embedder.embed(['a'])
    expect(llm.loadEmbedding).toHaveBeenCalledTimes(2)
  })
})
