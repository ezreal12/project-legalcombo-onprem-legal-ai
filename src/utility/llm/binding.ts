// The mock seam. A thin projection of the node-llama-cpp API that the engine
// actually uses. NodeLlamaCppEngine depends ONLY on these types — never on
// node-llama-cpp itself. The single real implementation lives in
// nodeLlamaCppBinding.ts (dynamic import), wired in only at the utility-process
// entry point (host.ts). Unit tests inject a fake binding, so the native module
// and multi-GB GGUF never enter the test import graph.

import type { BuildTarget } from '../../shared/llm/types'

export interface PromptCallOptions {
  onToken?: (token: string) => void
  signal?: AbortSignal
  maxTokens?: number
}

export interface ChatSessionHandle {
  prompt(text: string, options: PromptCallOptions): Promise<string>
}

export interface EmbeddingHandle {
  getEmbeddingFor(text: string): Promise<{ vector: number[] }>
}

export interface ModelHandle {
  createChatSession(options: { contextSize: number }): Promise<ChatSessionHandle>
  createEmbeddingContext(): Promise<EmbeddingHandle>
  dispose(): Promise<void>
}

export interface LlamaHandle {
  loadModel(options: { modelPath: string }): Promise<ModelHandle>
  dispose(): Promise<void>
}

export interface NodeLlamaCppBinding {
  getLlama(options: { gpu: false | 'auto'; buildTarget: BuildTarget }): Promise<LlamaHandle>
}
