import { describe, expect, it, vi } from 'vitest'
import { LlmService } from '../../../src/main/llm/LlmService'
import type { Transport } from '../../../src/shared/llm/transport'
import type { ResponseMessage } from '../../../src/shared/llm/protocol'
import { GIB, MODEL_CATALOG, resolveModelPath } from '../../../src/shared/llm/modelCatalog'
import type { MemoryInfo } from '../../../src/shared/llm/hardwareTier'
import type { CpuFeatures } from '../../../src/shared/llm/cpuFeatures'

class FakeTransport implements Transport {
  posted: any[] = []
  private handler?: (m: unknown) => void
  post(m: unknown) {
    this.posted.push(m)
  }
  onMessage(h: (m: unknown) => void) {
    this.handler = h
  }
  close() {}
  receive(m: ResponseMessage) {
    this.handler?.(m)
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

  it('sanity: catalog path helper is the one used for load', () => {
    expect(resolveModelPath('top-q5', '/models')).toBe('/models/' + MODEL_CATALOG['top-q5'].filename)
  })
})
