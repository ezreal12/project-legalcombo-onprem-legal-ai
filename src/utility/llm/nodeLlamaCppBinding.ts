// THE ONLY file that imports the real node-llama-cpp library.
// node-llama-cpp v3 is ESM-only while the Electron utility bundle is CJS, so we
// use a lazy dynamic `import()`. This both solves the interop and reinforces the
// seam: the native module + multi-GB GGUF only ever enter the process here, at
// the utility entry point — never in the unit-test import graph.
//
// NOTE: node-llama-cpp auto-detects CPU features (AVX2/AVX512) when selecting its
// prebuilt binary, so `buildTarget` (from our pure resolveBuildTarget) is carried
// for logging/verification of the intended target; binary selection itself is
// delegated to the library.

import type { Llama, LlamaModel } from 'node-llama-cpp'
import type {
  ChatSessionHandle,
  EmbeddingHandle,
  LlamaHandle,
  ModelHandle,
  NodeLlamaCppBinding,
  PromptCallOptions,
} from './binding'

type NodeLlamaCppModule = typeof import('node-llama-cpp')

let modulePromise: Promise<NodeLlamaCppModule> | undefined

function loadModule(): Promise<NodeLlamaCppModule> {
  if (!modulePromise) {
    modulePromise = import('node-llama-cpp')
  }
  return modulePromise
}

function wrapChatSession(mod: NodeLlamaCppModule, model: LlamaModel) {
  return async (opts: { contextSize: number }): Promise<ChatSessionHandle> => {
    const context = await model.createContext({ contextSize: opts.contextSize })
    const contextSequence = context.getSequence()
    const session = new mod.LlamaChatSession({ contextSequence })
    return {
      prompt(text: string, options: PromptCallOptions): Promise<string> {
        return session.prompt(text, {
          onTextChunk: options.onToken,
          signal: options.signal,
          maxTokens: options.maxTokens,
        })
      },
    }
  }
}

function wrapEmbeddingContext(model: LlamaModel) {
  return async (): Promise<EmbeddingHandle> => {
    const context = await model.createEmbeddingContext()
    return {
      async getEmbeddingFor(text: string): Promise<{ vector: number[] }> {
        const embedding = await context.getEmbeddingFor(text)
        return { vector: [...embedding.vector] }
      },
    }
  }
}

function wrapModel(mod: NodeLlamaCppModule, model: LlamaModel): ModelHandle {
  return {
    createChatSession: wrapChatSession(mod, model),
    createEmbeddingContext: wrapEmbeddingContext(model),
    dispose: () => model.dispose(),
  }
}

function wrapLlama(mod: NodeLlamaCppModule, llama: Llama): LlamaHandle {
  return {
    async loadModel(opts: { modelPath: string }): Promise<ModelHandle> {
      const model = await llama.loadModel({ modelPath: opts.modelPath })
      return wrapModel(mod, model)
    },
    dispose: () => llama.dispose(),
  }
}

export const nodeLlamaCppBinding: NodeLlamaCppBinding = {
  async getLlama(options): Promise<LlamaHandle> {
    const mod = await loadModule()
    const llama = await mod.getLlama({ gpu: options.gpu })
    return wrapLlama(mod, llama)
  },
}
