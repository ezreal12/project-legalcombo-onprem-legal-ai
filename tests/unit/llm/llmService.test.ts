import { describe, expect, it, vi } from 'vitest'
import { LlmService } from '../../../src/main/llm/LlmService'
import type { Transport } from '../../../src/shared/llm/transport'
import type { ResponseMessage } from '../../../src/shared/llm/protocol'
import { GIB, resolveEmbeddingModelPath, resolveModelPath } from '../../../src/shared/llm/modelCatalog'
import type { MemoryInfo } from '../../../src/shared/llm/hardwareTier'
import type { CpuFeatures } from '../../../src/shared/llm/cpuFeatures'

class FakeTransport implements Transport {
  posted: any[] = []
  private handler?: (m: unknown) => void
  private closeHandlers: Array<() => void> = []
  post(m: unknown) {
    this.posted.push(m)
  }
  onMessage(h: (m: unknown) => void) {
    this.handler = h
  }
  onClose(h: () => void) {
    this.closeHandlers.push(h)
  }
  close() {}
  receive(m: ResponseMessage) {
    this.handler?.(m)
  }
  simulateDisconnect() {
    for (const h of this.closeHandlers) h()
  }
  last(type: string) {
    return [...this.posted].reverse().find((p) => p.type === type)
  }
}

const AMPLE: MemoryInfo = { totalBytes: 64 * GIB, availableBytes: 40 * GIB }
const STARVED: MemoryInfo = { totalBytes: 8 * GIB, availableBytes: 1 * GIB }
const AVX2: CpuFeatures = { avx2: true, source: 'cpuinfo' }

const setup = (mem: MemoryInfo, cpu: CpuFeatures = AVX2) => {
  const transport = new FakeTransport()
  const service = new LlmService({
    createTransport: () => transport,
    readMemoryInfo: () => mem,
    detectCpuFeatures: () => cpu,
    modelsDir: '/models',
  })
  return { service, transport }
}

describe('LlmService.load memory gating', () => {
  it('hard-blocks on insufficient RAM and posts no load message', async () => {
    const { service, transport } = setup(STARVED)
    await expect(service.load()).rejects.toMatchObject({ code: 'RAM_INSUFFICIENT' })
    expect(transport.posted.find((m) => m.type === 'load')).toBeUndefined()
  })

  it('posts a load with the selected tier, build target, and resolved model path', async () => {
    const { service, transport } = setup(AMPLE, AVX2)
    const pending = service.load()

    const loadMsg = transport.last('load')
    expect(loadMsg.options).toMatchObject({
      tier: 'top-q5',
      buildTarget: 'avx2',
      modelPath: resolveModelPath('top-q5', '/models'),
    })

    transport.receive({
      type: 'result',
      id: loadMsg.id,
      result: { tier: 'top-q5', modelPath: loadMsg.options.modelPath, contextSize: 4096, loadDurationMs: 5 },
    })
    await expect(pending).resolves.toMatchObject({ tier: 'top-q5', loadDurationMs: 5 })
  })

  it('selects the noavx2 build target when AVX2 is absent', async () => {
    const { service, transport } = setup(AMPLE, { avx2: false, source: 'cpuinfo' })
    void service.load()
    expect(transport.last('load').options.buildTarget).toBe('noavx2')
  })
})

describe('LlmService.loadEmbedding', () => {
  it('posts a loadEmbedding request with the resolved embedding model path and build target', async () => {
    const { service, transport } = setup(AMPLE, AVX2)
    const pending = service.loadEmbedding()

    const msg = transport.last('loadEmbedding')
    expect(msg.options).toMatchObject({
      buildTarget: 'avx2',
      modelPath: resolveEmbeddingModelPath('/models'),
    })

    transport.receive({ type: 'result', id: msg.id, result: null })
    await expect(pending).resolves.toBeUndefined()
  })
})

describe('LlmService streaming and correlation', () => {
  it('forwards token messages to onToken in order and ignores mismatched request ids', async () => {
    const { service, transport } = setup(AMPLE)
    const onToken = vi.fn()
    const pending = service.promptStreaming({ requestId: 'rr', prompt: 'go' }, onToken)
    const msg = transport.last('promptStreaming')

    transport.receive({ type: 'token', requestId: 'rr', token: 'a' })
    transport.receive({ type: 'token', requestId: 'OTHER', token: 'nope' })
    transport.receive({ type: 'token', requestId: 'rr', token: 'b' })
    transport.receive({
      type: 'result',
      id: msg.id,
      result: { requestId: 'rr', text: 'ab', aborted: false, metrics: { firstTokenLatencyMs: 1, totalDurationMs: 2, tokenCount: 2 } },
    })

    await expect(pending).resolves.toMatchObject({ text: 'ab' })
    expect(onToken.mock.calls.map((c) => c[0].token)).toEqual(['a', 'b'])
  })

  it('ignores a result with a non-matching correlation id', async () => {
    const { service, transport } = setup(AMPLE)
    const pending = service.prompt({ requestId: 'p1', prompt: 'x' })
    const msg = transport.last('prompt')

    transport.receive({ type: 'result', id: 'some-other-id', result: null })
    let settled = false
    void pending.then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(false)

    transport.receive({
      type: 'result',
      id: msg.id,
      result: { requestId: 'p1', text: 'done', aborted: false, metrics: { firstTokenLatencyMs: 1, totalDurationMs: 2, tokenCount: 1 } },
    })
    await expect(pending).resolves.toMatchObject({ text: 'done' })
  })

  it('rejects the correlated promise with the mapped error code', async () => {
    const { service, transport } = setup(AMPLE)
    const pending = service.prompt({ requestId: 'p2', prompt: 'x' })
    const msg = transport.last('prompt')

    transport.receive({ type: 'error', id: msg.id, code: 'NOT_LOADED', message: 'no model' })
    await expect(pending).rejects.toMatchObject({ code: 'NOT_LOADED' })
  })

  it('posts an abort message carrying the request id', () => {
    const { service, transport } = setup(AMPLE)
    service.abort('rr')
    expect(transport.last('abort')).toMatchObject({ requestId: 'rr' })
  })
})

describe('LlmService utility-process error forwarding (TASK-005)', () => {
  it('threads the injected onChildLog sink through to createTransport so utility-process errors reach the logger', () => {
    const transport = new FakeTransport()
    const onChildLog = vi.fn()
    let receivedSink: ((event: unknown) => void) | undefined
    const service = new LlmService({
      createTransport: (sink) => {
        receivedSink = sink
        return transport
      },
      readMemoryInfo: () => AMPLE,
      detectCpuFeatures: () => AVX2,
      modelsDir: '/models',
      onChildLog,
    })

    // Any call that lazily creates the transport should have received the sink.
    void service.load()

    expect(receivedSink).toBe(onChildLog)
  })

  it('leaves the sink undefined when the caller does not inject one (transport factory still fakeable with zero args)', () => {
    const transport = new FakeTransport()
    let receivedSink: ((event: unknown) => void) | undefined = () => {}
    const service = new LlmService({
      createTransport: (sink) => {
        receivedSink = sink
        return transport
      },
      readMemoryInfo: () => AMPLE,
      detectCpuFeatures: () => AVX2,
      modelsDir: '/models',
    })

    void service.load()

    expect(receivedSink).toBeUndefined()
  })
})

describe('LlmService transport disconnect handling', () => {
  it('rejects every in-flight request with ENGINE_DISCONNECTED when the transport closes', async () => {
    const { service, transport } = setup(AMPLE)
    const promptPending = service.prompt({ requestId: 'p1', prompt: 'x' })
    const embedPending = service.embed({ texts: ['a'] })

    transport.simulateDisconnect()

    await expect(promptPending).rejects.toMatchObject({ code: 'ENGINE_DISCONNECTED' })
    await expect(embedPending).rejects.toMatchObject({ code: 'ENGINE_DISCONNECTED' })
  })

  it('does not hang a request made after a disconnect — it respawns a fresh transport', async () => {
    const { service, transport } = setup(AMPLE)
    const orphaned = service.prompt({ requestId: 'p1', prompt: 'x' })
    orphaned.catch(() => {})
    transport.simulateDisconnect()
    await expect(orphaned).rejects.toMatchObject({ code: 'ENGINE_DISCONNECTED' })

    const pending = service.prompt({ requestId: 'p2', prompt: 'y' })
    const msg = transport.last('prompt')
    expect(msg.request.requestId).toBe('p2')

    transport.receive({
      type: 'result',
      id: msg.id,
      result: { requestId: 'p2', text: 'ok', aborted: false, metrics: { firstTokenLatencyMs: 1, totalDurationMs: 2, tokenCount: 1 } },
    })
    await expect(pending).resolves.toMatchObject({ text: 'ok' })
  })
})
