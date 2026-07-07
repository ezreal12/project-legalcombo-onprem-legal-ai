// Discriminated-union messages crossing the main <-> utility MessagePort,
// plus runtime type guards. Requests carry a correlation `id`; streaming
// `token` responses correlate by `requestId`.

import type {
  BuildTarget,
  EmbedRequest,
  EmbedResult,
  LlmErrorCode,
  LoadOptions,
  LoadResult,
  PromptRequest,
  PromptResult,
} from './types'

export interface LoadRequest {
  type: 'load'
  id: string
  options: LoadOptions
}
export interface LoadEmbeddingRequest {
  type: 'loadEmbedding'
  id: string
  options: { modelPath: string; buildTarget: BuildTarget }
}
export interface PromptRequestMessage {
  type: 'prompt'
  id: string
  request: PromptRequest
}
export interface PromptStreamingRequestMessage {
  type: 'promptStreaming'
  id: string
  request: PromptRequest
}
export interface EmbedRequestMessage {
  type: 'embed'
  id: string
  request: EmbedRequest
}
export interface UnloadRequest {
  type: 'unload'
  id: string
}
export interface AbortRequest {
  type: 'abort'
  id: string
  requestId: string
}

export type RequestMessage =
  | LoadRequest
  | LoadEmbeddingRequest
  | PromptRequestMessage
  | PromptStreamingRequestMessage
  | EmbedRequestMessage
  | UnloadRequest
  | AbortRequest

export interface TokenMessage {
  type: 'token'
  requestId: string
  token: string
}
export interface ResultMessage {
  type: 'result'
  id: string
  result: PromptResult | LoadResult | EmbedResult | null
}
export interface ErrorMessage {
  type: 'error'
  id: string
  code: LlmErrorCode
  message: string
  userMessage?: string
}
export interface ReadyMessage {
  type: 'ready'
}

export type ResponseMessage = TokenMessage | ResultMessage | ErrorMessage | ReadyMessage

const REQUEST_TYPES = new Set(['load', 'loadEmbedding', 'prompt', 'promptStreaming', 'embed', 'unload', 'abort'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

// Nested-payload shape guards. These check TYPES only (not numeric bounds —
// bounds are enforced at the engine layer so a violation produces a proper
// LlmEngineError/INVALID_REQUEST rejection instead of being silently dropped
// here with no way to correlate a response back to the caller).
function isLoadOptions(value: unknown): value is LoadOptions {
  return (
    isRecord(value) &&
    typeof value.modelPath === 'string' &&
    typeof value.tier === 'string' &&
    typeof value.buildTarget === 'string' &&
    (value.contextSize === undefined || typeof value.contextSize === 'number')
  )
}

function isEmbeddingLoadOptions(value: unknown): value is { modelPath: string; buildTarget: BuildTarget } {
  return isRecord(value) && typeof value.modelPath === 'string' && typeof value.buildTarget === 'string'
}

function isPromptRequestShape(value: unknown): value is PromptRequest {
  return (
    isRecord(value) &&
    typeof value.requestId === 'string' &&
    typeof value.prompt === 'string' &&
    (value.context === undefined || typeof value.context === 'string') &&
    // Number.isFinite (not a bare typeof check) rejects NaN/Infinity here, at the
    // trust boundary; the *bound* (<=0 / > MAX_PROMPT_MAX_TOKENS) is still enforced
    // at the engine layer per this file's own design (see comment above).
    (value.maxTokens === undefined || Number.isFinite(value.maxTokens))
  )
}

function isEmbedRequestShape(value: unknown): value is EmbedRequest {
  return isRecord(value) && Array.isArray(value.texts) && value.texts.every((t) => typeof t === 'string')
}

export function isRequestMessage(value: unknown): value is RequestMessage {
  if (!isRecord(value) || typeof value.type !== 'string' || !REQUEST_TYPES.has(value.type)) {
    return false
  }
  // Every request must carry a string correlation id.
  if (typeof value.id !== 'string') return false

  switch (value.type) {
    case 'load':
      return isLoadOptions(value.options)
    case 'loadEmbedding':
      return isEmbeddingLoadOptions(value.options)
    case 'prompt':
    case 'promptStreaming':
      return isPromptRequestShape(value.request)
    case 'embed':
      return isEmbedRequestShape(value.request)
    case 'unload':
      return true
    case 'abort':
      return typeof value.requestId === 'string'
    default:
      return false
  }
}

export function isTokenMessage(value: unknown): value is TokenMessage {
  return isRecord(value) && value.type === 'token' && typeof value.requestId === 'string' && typeof value.token === 'string'
}

export function isResultMessage(value: unknown): value is ResultMessage {
  return isRecord(value) && value.type === 'result' && typeof value.id === 'string'
}

export function isErrorMessage(value: unknown): value is ErrorMessage {
  return isRecord(value) && value.type === 'error' && typeof value.id === 'string' && typeof value.code === 'string'
}

export function isReadyMessage(value: unknown): value is ReadyMessage {
  return isRecord(value) && value.type === 'ready'
}

export function isResponseMessage(value: unknown): value is ResponseMessage {
  return isTokenMessage(value) || isResultMessage(value) || isErrorMessage(value) || isReadyMessage(value)
}
