import { describe, expect, it, vi } from 'vitest'
import { LlmHost } from '../../../src/utility/llm/LlmHost'
import type { Transport } from '../../../src/shared/llm/transport'
import type { EmbeddingEngine, LlmEngine, PromptResult, TokenChunk } from '../../../src/shared/llm/types'
import { LlmEngineError } from '../../../src/shared/llm/types'
import type { RequestMessage } from '../../../src/shared/llm/protocol'

class FakeTransport implements Transport {
  posted: any[] = []
  private handler?: (m: unknown) => void
  post(m: unknown) {
    this.posted.push(m)
  }
  onMessage(h: (m: unknown) => void) {
    this.handler = h
  }
  onClose() {}
  close() {}
  receive(m: RequestMessage) {
    return this.handler?.(m)
  }
  byType(type: string) {
    return this.posted.filter((p) => p.type === type)
  }
}

const engineStub = (over: Partial<LlmEngine> = {}): LlmEngine => ({
  load: vi.fn(async () => ({ tier: 'top-q4' as const, modelPath: '/m', contextSize: 4096, loadDurationMs: 1 })),
  prompt: vi.fn(async () => result('r')),
  promptStreaming: vi.fn(async () => result('r')),
  unload: vi.fn(async () => {}),
  abort: vi.fn(),
  ...over,
})

const embeddingStub = (over: Partial<EmbeddingEngine> = {}): EmbeddingEngine => ({
  load: vi.fn(async () => {}),
  embed: vi.fn(async () => ({ vectors: [[1, 2]], dimensions: 2 })),
  unload: vi.fn(async () => {}),
  ...over,
})

const result = (requestId: string): PromptResult => ({
  requestId,
  text: 'ok',
  aborted: false,
  metrics: { firstTokenLatencyMs: 1, totalDurationMs: 2, tokenCount: 1 },
})

describe('LlmHost router', () => {
  it('posts a ready message when started', () => {
    const transport = new FakeTransport()
    new LlmHost(transport, engineStub(), embeddingStub()).start()
    expect(transport.byType('ready')).toHaveLength(1)
  })

  it('drives promptStreaming, emitting token messages then a result', async () => {
    const transport = new FakeTransport()
    const promptStreaming = vi.fn(async (_req, onToken: (c: TokenChunk) => void) => {
      onToken({ requestId: 'r7', token: 'A' })
      onToken({ requestId: 'r7', token: 'B' })
      return result('r7')
    })
    const host = new LlmHost(transport, engineStub({ promptStreaming }), embeddingStub())
    host.start()

    await transport.receive({ type: 'promptStreaming', id: 'req1', request: { requestId: 'r7', prompt: 'go' } })

    expect(transport.byType('token').map((t) => t.token)).toEqual(['A', 'B'])
    const results = transport.byType('result')
    expect(results).toHaveLength(1)
    expect(results[0].id).toBe('req1')
  })

  it('routes an abort message to engine.abort with the request id', async () => {
    const transport = new FakeTransport()
    const abort = vi.fn()
    const host = new LlmHost(transport, engineStub({ abort }), embeddingStub())
    host.start()

    await transport.receive({ type: 'abort', id: 'req2', requestId: 'r9' })

    expect(abort).toHaveBeenCalledWith('r9')
  })

  it('routes embed messages to the embedding engine', async () => {
    const transport = new FakeTransport()
    const embed = vi.fn(async () => ({ vectors: [[9]], dimensions: 1 }))
    const host = new LlmHost(transport, engineStub(), embeddingStub({ embed }))
    host.start()

    await transport.receive({ type: 'embed', id: 'req3', request: { texts: ['q'] } })

    expect(embed).toHaveBeenCalledWith({ texts: ['q'] })
    expect(transport.byType('result')[0].result).toEqual({ vectors: [[9]], dimensions: 1 })
  })

  it('routes loadEmbedding messages to the embedding engine and posts a result', async () => {
    const transport = new FakeTransport()
    const load = vi.fn(async () => undefined)
    const host = new LlmHost(transport, engineStub(), embeddingStub({ load }))
    host.start()

    await transport.receive({
      type: 'loadEmbedding',
      id: 'req5',
      options: { modelPath: '/e.gguf', buildTarget: 'noavx2' },
    })

    expect(load).toHaveBeenCalledWith({ modelPath: '/e.gguf', buildTarget: 'noavx2' })
    const results = transport.byType('result')
    expect(results).toHaveLength(1)
    expect(results[0].id).toBe('req5')
  })

  it('unload disposes both the main engine and the embedding engine', async () => {
    const transport = new FakeTransport()
    const unload = vi.fn(async () => {})
    const embeddingUnload = vi.fn(async () => {})
    const host = new LlmHost(transport, engineStub({ unload }), embeddingStub({ unload: embeddingUnload }))
    host.start()

    await transport.receive({ type: 'unload', id: 'req6' })
    // dispatch() awaits Promise.all([...]) — one more microtask hop than a
    // single await, so flush a macrotask to let it settle before asserting.
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(unload).toHaveBeenCalled()
    expect(embeddingUnload).toHaveBeenCalled()
    expect(transport.byType('result')[0].id).toBe('req6')
  })

  it('maps an engine error to an error message with the LlmEngineError code', async () => {
    const transport = new FakeTransport()
    const load = vi.fn(async () => {
      throw new LlmEngineError('RAM_INSUFFICIENT', 'nope', 'user-facing')
    })
    const host = new LlmHost(transport, engineStub({ load }), embeddingStub())
    host.start()

    await transport.receive({
      type: 'load',
      id: 'req4',
      options: { modelPath: '/m', tier: 'top-q4', buildTarget: 'noavx2' },
    })

    const errors = transport.byType('error')
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatchObject({ id: 'req4', code: 'RAM_INSUFFICIENT', userMessage: 'user-facing' })
  })

  it('wraps a plain (non-LlmEngineError) thrown error into a LOAD_FAILED error message', async () => {
    const transport = new FakeTransport()
    const load = vi.fn(async () => {
      throw new Error('native boom')
    })
    const host = new LlmHost(transport, engineStub({ load }), embeddingStub())
    host.start()

    await transport.receive({
      type: 'load',
      id: 'req7',
      options: { modelPath: '/m', tier: 'top-q4', buildTarget: 'noavx2' },
    })

    const errors = transport.byType('error')
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatchObject({ id: 'req7', code: 'LOAD_FAILED', message: 'native boom' })
    expect(errors[0].userMessage).toBeUndefined()
  })

  it('ignores malformed inbound messages', async () => {
    const transport = new FakeTransport()
    new LlmHost(transport, engineStub(), embeddingStub()).start()
    await transport.receive({ type: 'garbage' } as never)
    expect(transport.byType('error')).toHaveLength(0)
  })
})
