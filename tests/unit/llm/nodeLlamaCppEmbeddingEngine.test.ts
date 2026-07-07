import { describe, expect, it, vi } from 'vitest'
import { NodeLlamaCppEmbeddingEngine } from '../../../src/utility/llm/NodeLlamaCppEmbeddingEngine'
import type {
  EmbeddingHandle,
  LlamaHandle,
  ModelHandle,
  NodeLlamaCppBinding,
} from '../../../src/utility/llm/binding'
import { EMBEDDING_MODEL } from '../../../src/shared/llm/modelCatalog'

// Fake embedding context: returns a deterministic vector derived from text length.
class FakeEmbeddingCtx implements EmbeddingHandle {
  getEmbeddingFor = vi.fn(async (text: string) => ({ vector: [text.length, text.length * 2, 0.5] }))
}

class FakeModel implements ModelHandle {
  ctx = new FakeEmbeddingCtx()
  createChatSession = vi.fn(async () => {
    throw new Error('not used in embedding tests')
  })
  createEmbeddingContext = vi.fn(async () => this.ctx)
  dispose = vi.fn(async () => {})
}

class FakeLlama implements LlamaHandle {
  constructor(private readonly model: FakeModel) {}
  loadModel = vi.fn(async (_opts: { modelPath: string }) => this.model)
  dispose = vi.fn(async () => {})
}

class FakeBinding implements NodeLlamaCppBinding {
  model = new FakeModel()
  llama = new FakeLlama(this.model)
  getLlama = vi.fn(async (_opts: { gpu: false | 'auto'; buildTarget: string }) => this.llama)
}

const opts = { modelPath: '/models/' + EMBEDDING_MODEL.filename, buildTarget: 'noavx2' as const }

describe('NodeLlamaCppEmbeddingEngine', () => {
  it('loads the embedding context via the binding with the resolved path and build target', async () => {
    const binding = new FakeBinding()
    const engine = new NodeLlamaCppEmbeddingEngine(binding)

    await engine.load(opts)

    expect(binding.getLlama).toHaveBeenCalledWith({ gpu: false, buildTarget: 'noavx2' })
    expect(binding.llama.loadModel).toHaveBeenCalledWith({ modelPath: opts.modelPath })
    expect(binding.model.createEmbeddingContext).toHaveBeenCalled()
  })

  it('embeds texts in input order and reports vector dimensions', async () => {
    const binding = new FakeBinding()
    const engine = new NodeLlamaCppEmbeddingEngine(binding)
    await engine.load(opts)

    const result = await engine.embed({ texts: ['ab', 'cdef'] })

    expect(result.vectors).toEqual([
      [2, 4, 0.5],
      [4, 8, 0.5],
    ])
    expect(result.dimensions).toBe(3)
    expect(binding.model.ctx.getEmbeddingFor.mock.calls.map((c) => c[0])).toEqual(['ab', 'cdef'])
  })

  it('reports zero dimensions for an empty batch', async () => {
    const engine = new NodeLlamaCppEmbeddingEngine(new FakeBinding())
    await engine.load(opts)
    const result = await engine.embed({ texts: [] })
    expect(result.vectors).toEqual([])
    expect(result.dimensions).toBe(0)
  })

  it('rejects embed with NOT_LOADED before load and after unload', async () => {
    const binding = new FakeBinding()
    const engine = new NodeLlamaCppEmbeddingEngine(binding)

    await expect(engine.embed({ texts: ['x'] })).rejects.toMatchObject({ code: 'NOT_LOADED' })

    await engine.load(opts)
    await engine.unload()
    expect(binding.model.dispose).toHaveBeenCalled()
    await expect(engine.embed({ texts: ['x'] })).rejects.toMatchObject({ code: 'NOT_LOADED' })
  })
})
