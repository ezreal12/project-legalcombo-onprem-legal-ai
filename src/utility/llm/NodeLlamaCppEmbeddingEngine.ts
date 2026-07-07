// Runtime query-embedding mode (Qwen3-Embedding-0.6B) over the same binding seam.
// Distinct from TASK-010's ingest-time embedding: this serves live query vectors.

import type { EmbeddingHandle, LlamaHandle, ModelHandle, NodeLlamaCppBinding } from './binding'
import {
  LlmEngineError,
  MAX_EMBED_TEXTS,
  MAX_EMBED_TEXT_LENGTH,
  type BuildTarget,
  type EmbedRequest,
  type EmbedResult,
  type EmbeddingEngine,
} from '../../shared/llm/types'

export class NodeLlamaCppEmbeddingEngine implements EmbeddingEngine {
  private llama?: LlamaHandle
  private model?: ModelHandle
  private context?: EmbeddingHandle

  constructor(private readonly binding: NodeLlamaCppBinding) {}

  async load(options: { modelPath: string; buildTarget: BuildTarget }): Promise<void> {
    if (this.context) {
      throw new LlmEngineError('ALREADY_LOADED', 'Embedding model already loaded; call unload() first.')
    }
    try {
      const llama = await this.binding.getLlama({ gpu: false, buildTarget: options.buildTarget })
      const model = await llama.loadModel({ modelPath: options.modelPath })
      const context = await model.createEmbeddingContext()
      this.llama = llama
      this.model = model
      this.context = context
    } catch (err) {
      if (err instanceof LlmEngineError) throw err
      throw new LlmEngineError('LOAD_FAILED', `Embedding model load failed: ${(err as Error).message}`)
    }
  }

  async embed(request: EmbedRequest): Promise<EmbedResult> {
    const context = this.context
    if (!context) {
      throw new LlmEngineError('NOT_LOADED', 'No embedding model loaded; call load() first.')
    }
    if (request.texts.length > MAX_EMBED_TEXTS) {
      throw new LlmEngineError(
        'INVALID_REQUEST',
        `Too many texts in one embed() call: ${request.texts.length} exceeds the limit of ${MAX_EMBED_TEXTS}.`,
      )
    }
    for (const text of request.texts) {
      if (text.length > MAX_EMBED_TEXT_LENGTH) {
        throw new LlmEngineError(
          'INVALID_REQUEST',
          `Text length ${text.length} exceeds the limit of ${MAX_EMBED_TEXT_LENGTH} characters.`,
        )
      }
    }
    // Issue all embedding calls concurrently (not sequentially) so
    // LlamaEmbeddingContext can batch them into a single forward pass; order is
    // preserved by Promise.all regardless of individual resolution order.
    const vectors = (await Promise.all(request.texts.map((text) => context.getEmbeddingFor(text)))).map(
      ({ vector }) => vector,
    )
    return { vectors, dimensions: vectors[0]?.length ?? 0 }
  }

  async unload(): Promise<void> {
    await this.model?.dispose()
    await this.llama?.dispose()
    this.context = undefined
    this.model = undefined
    this.llama = undefined
  }
}
