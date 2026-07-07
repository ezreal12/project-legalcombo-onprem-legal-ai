import { describe, expect, it } from 'vitest'
import {
  isErrorMessage,
  isReadyMessage,
  isRequestMessage,
  isResponseMessage,
  isResultMessage,
  isTokenMessage,
  type RequestMessage,
  type ResponseMessage,
} from '../../../src/shared/llm/protocol'

const requests: RequestMessage[] = [
  { type: 'load', id: 'a', options: { modelPath: '/m.gguf', tier: 'top-q4', buildTarget: 'noavx2' } },
  { type: 'loadEmbedding', id: 'g', options: { modelPath: '/e.gguf', buildTarget: 'noavx2' } },
  { type: 'prompt', id: 'b', request: { requestId: 'r1', prompt: 'hi' } },
  { type: 'promptStreaming', id: 'c', request: { requestId: 'r2', prompt: 'hi' } },
  { type: 'embed', id: 'd', request: { texts: ['x', 'y'] } },
  { type: 'unload', id: 'e' },
  { type: 'abort', id: 'f', requestId: 'r2' },
]

const responses: ResponseMessage[] = [
  { type: 'token', requestId: 'r2', token: 'he' },
  { type: 'result', id: 'b', result: { requestId: 'r1', text: 'hi', aborted: false, metrics: { firstTokenLatencyMs: 1, totalDurationMs: 2, tokenCount: 1 } } },
  { type: 'error', id: 'e', code: 'NOT_LOADED', message: 'not loaded' },
  { type: 'ready' },
]

describe('protocol type guards', () => {
  it('recognizes every request message and preserves its correlation id', () => {
    for (const msg of requests) {
      expect(isRequestMessage(msg)).toBe(true)
      expect(isResponseMessage(msg)).toBe(false)
      // Every request carries a string correlation id.
      expect(typeof msg.id).toBe('string')
    }
  })

  it('recognizes every response message', () => {
    for (const msg of responses) {
      expect(isResponseMessage(msg)).toBe(true)
      expect(isRequestMessage(msg)).toBe(false)
    }
  })

  it('discriminates specific response guards', () => {
    expect(isTokenMessage({ type: 'token', requestId: 'r', token: 't' })).toBe(true)
    expect(isTokenMessage({ type: 'result', id: 'x', result: {} as never })).toBe(false)
    expect(isResultMessage({ type: 'result', id: 'x', result: {} as never })).toBe(true)
    expect(isErrorMessage({ type: 'error', id: 'x', code: 'ABORTED', message: 'm' })).toBe(true)
    expect(isReadyMessage({ type: 'ready' })).toBe(true)
  })

  it('rejects unknown and malformed messages', () => {
    expect(isRequestMessage({ type: 'nope' })).toBe(false)
    expect(isResponseMessage({ type: 'nope' })).toBe(false)
    expect(isRequestMessage(null)).toBe(false)
    expect(isRequestMessage(undefined)).toBe(false)
    expect(isRequestMessage('load')).toBe(false)
    expect(isResponseMessage(42)).toBe(false)
    // Right type tag but missing required correlation id.
    expect(isRequestMessage({ type: 'prompt' })).toBe(false)
  })

  it('rejects requests with a missing or malformed nested payload', () => {
    // 'prompt' with no request payload at all.
    expect(isRequestMessage({ type: 'prompt', id: 'x' })).toBe(false)
    // 'prompt' request payload missing the required prompt string.
    expect(isRequestMessage({ type: 'prompt', id: 'x', request: { requestId: 'r1' } })).toBe(false)
    // 'prompt' request payload with a non-string prompt.
    expect(isRequestMessage({ type: 'prompt', id: 'x', request: { requestId: 'r1', prompt: 42 } })).toBe(false)
    // 'load' options missing modelPath.
    expect(isRequestMessage({ type: 'load', id: 'x', options: { tier: 'top-q4', buildTarget: 'noavx2' } })).toBe(
      false,
    )
    // 'loadEmbedding' options with a non-string buildTarget.
    expect(
      isRequestMessage({ type: 'loadEmbedding', id: 'x', options: { modelPath: '/e.gguf', buildTarget: 7 } }),
    ).toBe(false)
    // 'embed' request with a non-array texts field.
    expect(isRequestMessage({ type: 'embed', id: 'x', request: { texts: 'not-an-array' } })).toBe(false)
    // 'embed' request with a non-string element in texts.
    expect(isRequestMessage({ type: 'embed', id: 'x', request: { texts: ['ok', 42] } })).toBe(false)
  })

  it('rejects prompt/promptStreaming requests with a non-finite maxTokens', () => {
    // typeof NaN === 'number' and typeof Infinity === 'number', so a bare
    // typeof check would let these through; the guard must use Number.isFinite.
    expect(
      isRequestMessage({ type: 'prompt', id: 'x', request: { requestId: 'r1', prompt: 'hi', maxTokens: NaN } }),
    ).toBe(false)
    expect(
      isRequestMessage({
        type: 'prompt',
        id: 'x',
        request: { requestId: 'r1', prompt: 'hi', maxTokens: Infinity },
      }),
    ).toBe(false)
    expect(
      isRequestMessage({
        type: 'promptStreaming',
        id: 'x',
        request: { requestId: 'r1', prompt: 'hi', maxTokens: -Infinity },
      }),
    ).toBe(false)
  })
})
