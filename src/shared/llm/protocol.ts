// Discriminated-union messages crossing the main <-> utility MessagePort,
// plus runtime type guards. Requests carry a correlation `id`; streaming
// `token` responses correlate by `requestId`.

import type { EmbedRequest, EmbedResult, LlmErrorCode, LoadOptions, LoadResult, PromptRequest, PromptResult } from './types'

export interface LoadRequest {
  type: 'load'
  id: string
  options: LoadOptions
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

const REQUEST_TYPES = new Set(['load', 'prompt', 'promptStreaming', 'embed', 'unload', 'abort'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isRequestMessage(value: unknown): value is RequestMessage {
  if (!isRecord(value) || typeof value.type !== 'string' || !REQUEST_TYPES.has(value.type)) {
    return false
  }
  // Every request must carry a string correlation id.
  if (typeof value.id !== 'string') return false
  if (value.type === 'abort' && typeof value.requestId !== 'string') return false
  return true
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
