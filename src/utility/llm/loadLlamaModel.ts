// Shared load/dispose helper for both engine classes over the mockable
// NodeLlamaCppBinding seam. Deliberately does NOT know about ChatSessionHandle
// vs EmbeddingHandle — each engine still owns its own type-specific step
// (createChatSession vs createEmbeddingContext) via the `afterLoad` callback,
// and its own field assignment. This only collapses the identical
// get-llama -> load-model -> wrap-failure-as-LOAD_FAILED and
// dispose-model -> dispose-llama shape that both engines shared verbatim.

import type { LlamaHandle, ModelHandle, NodeLlamaCppBinding } from './binding'
import { LlmEngineError, type BuildTarget } from '../../shared/llm/types'

export interface LoadLlamaModelOptions {
  modelPath: string
  buildTarget: BuildTarget
}

/**
 * Acquires `llama` and `model` through the binding seam, runs the caller's
 * `afterLoad` step (e.g. creating a chat session or embedding context) in the
 * same try/catch, and wraps any non-LlmEngineError failure from any of the
 * three steps as LOAD_FAILED with the caller-supplied context message.
 */
export async function loadLlamaModel<T = undefined>(
  binding: NodeLlamaCppBinding,
  options: LoadLlamaModelOptions,
  failureMessage: string,
  afterLoad?: (llama: LlamaHandle, model: ModelHandle) => Promise<T>,
): Promise<{ llama: LlamaHandle; model: ModelHandle; extra: T }> {
  try {
    const llama = await binding.getLlama({ gpu: false, buildTarget: options.buildTarget })
    const model = await llama.loadModel({ modelPath: options.modelPath })
    const extra = (afterLoad ? await afterLoad(llama, model) : undefined) as T
    return { llama, model, extra }
  } catch (err) {
    if (err instanceof LlmEngineError) throw err
    throw new LlmEngineError('LOAD_FAILED', `${failureMessage}: ${(err as Error).message}`)
  }
}

/** Disposes model then llama, tolerating either being unset (e.g. never loaded). */
export async function disposeLlamaModel(llama?: LlamaHandle, model?: ModelHandle): Promise<void> {
  await model?.dispose()
  await llama?.dispose()
}
