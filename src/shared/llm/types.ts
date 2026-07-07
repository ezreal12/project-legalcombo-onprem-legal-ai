// Shared LLM adapter contract (Electron-free, unit-testable).
// This is the downstream contract consumed by TASK-013 / TASK-015 / TASK-016.

export type ModelTier = 'top-q5' | 'top-q4' | 'fallback-q4' | 'insufficient'

/** CPU build target: node-llama-cpp ships AVX2 and non-AVX2 CPU binaries. */
export type BuildTarget = 'avx2' | 'noavx2'

export interface LoadOptions {
  modelPath: string
  tier: Exclude<ModelTier, 'insufficient'>
  contextSize?: number
  buildTarget: BuildTarget
}

export interface LoadResult {
  tier: ModelTier
  modelPath: string
  contextSize: number
  loadDurationMs: number
}

export interface PromptRequest {
  requestId: string
  prompt: string
  /** Retrieved RAG context injected by TASK-013; optional at this layer. */
  context?: string
  maxTokens?: number
}

export interface GenerationMetrics {
  /** Measured against the 25s (top) / 45s (fallback) OQ-002 targets. */
  firstTokenLatencyMs: number
  totalDurationMs: number
  tokenCount: number
}

export interface PromptResult {
  requestId: string
  text: string
  metrics: GenerationMetrics
  aborted: boolean
}

export interface TokenChunk {
  requestId: string
  token: string
}

export interface LlmEngine {
  load(options: LoadOptions): Promise<LoadResult>
  prompt(request: PromptRequest): Promise<PromptResult>
  promptStreaming(request: PromptRequest, onToken: (chunk: TokenChunk) => void): Promise<PromptResult>
  unload(): Promise<void>
  abort(requestId: string): void
}

// Embedding "mode" (Qwen3-Embedding-0.6B) — separate small contract, same binding seam.
export interface EmbedRequest {
  texts: string[]
}

export interface EmbedResult {
  vectors: number[][]
  dimensions: number
}

export interface EmbeddingEngine {
  load(options: { modelPath: string; buildTarget: BuildTarget }): Promise<void>
  embed(request: EmbedRequest): Promise<EmbedResult>
  unload(): Promise<void>
}

export type LlmErrorCode =
  | 'RAM_INSUFFICIENT'
  | 'NOT_LOADED'
  | 'ALREADY_LOADED'
  | 'LOAD_FAILED'
  | 'ABORTED'
  | 'INVALID_REQUEST'
  | 'ENGINE_DISCONNECTED'

/** Upper bound on requested generation length; guards the native context from an unbounded/oversized request. */
export const MAX_PROMPT_MAX_TOKENS = 4096
/** Upper bound on how many texts a single embed() call may batch. */
export const MAX_EMBED_TEXTS = 256
/** Upper bound (in UTF-16 code units) on a single embed() text. */
export const MAX_EMBED_TEXT_LENGTH = 8192
/** Upper bound (in UTF-16 code units) on PromptRequest.prompt; guards the native context from an oversized request. */
export const MAX_PROMPT_LENGTH = 8192
/** Upper bound (in UTF-16 code units) on PromptRequest.context (RAG-retrieved text). */
export const MAX_CONTEXT_LENGTH = 32768

/** User-facing (Korean) message shown when RAM is below the minimum required to run any model tier. */
export const RAM_INSUFFICIENT_MESSAGE =
  '사용 가능한 메모리가 부족하여 AI 모델을 실행할 수 없습니다. 메모리를 확보한 뒤 다시 시도하세요.'
/** User-facing (Korean) message shown when the LLM utility process disconnects before responding. */
export const ENGINE_DISCONNECTED_MESSAGE =
  'AI 모델 처리 프로세스와의 연결이 끊어졌습니다. 다시 시도해주세요.'

export class LlmEngineError extends Error {
  constructor(
    readonly code: LlmErrorCode,
    message: string,
    readonly userMessage?: string,
  ) {
    super(message)
    this.name = 'LlmEngineError'
  }
}
