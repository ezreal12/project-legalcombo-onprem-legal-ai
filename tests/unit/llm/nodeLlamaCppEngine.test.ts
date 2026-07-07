import { describe, expect, it, vi } from 'vitest'
import { NodeLlamaCppEngine } from '../../../src/utility/llm/NodeLlamaCppEngine'
import type {
  ChatSessionHandle,
  LlamaHandle,
  ModelHandle,
  NodeLlamaCppBinding,
  PromptCallOptions,
} from '../../../src/utility/llm/binding'
import { MODEL_CATALOG } from '../../../src/shared/llm/modelCatalog'
import {
  LlmEngineError,
  MAX_CONTEXT_LENGTH,
  MAX_PROMPT_LENGTH,
  MAX_PROMPT_MAX_TOKENS,
  type LoadOptions,
} from '../../../src/shared/llm/types'

const abortError = () => Object.assign(new Error('Aborted'), { name: 'AbortError' })

// A clock that returns each supplied timestamp in call order (clamps at the last).
const makeClock = (times: number[]) => {
  let i = 0
  return () => times[Math.min(i++, times.length - 1)]
}

class FakeSession implements ChatSessionHandle {
  lastSignal?: AbortSignal
  lastOptions?: PromptCallOptions
  constructor(
    private readonly tokens: string[],
    private readonly opts: { blockUntilAbort?: boolean } = {},
  ) {}

  async prompt(_text: string, options: PromptCallOptions): Promise<string> {
    this.lastSignal = options.signal
    this.lastOptions = options
    let out = ''
    for (const tok of this.tokens) {
      if (options.signal?.aborted) break
      options.onToken?.(tok)
      out += tok
    }
    if (this.opts.blockUntilAbort) {
      await new Promise<void>((_resolve, reject) => {
        if (options.signal?.aborted) return reject(abortError())
        options.signal?.addEventListener('abort', () => reject(abortError()))
      })
    }
    return out
  }
}

class FakeModel implements ModelHandle {
  disposed = false
  constructor(private readonly session: FakeSession) {}
  createChatSession = vi.fn(async (_opts: { contextSize: number }) => this.session)
  createEmbeddingContext = vi.fn(async () => {
    throw new Error('not used in engine tests')
  })
  dispose = vi.fn(async () => {
    this.disposed = true
  })
}

class FakeLlama implements LlamaHandle {
  disposed = false
  constructor(private readonly model: FakeModel) {}
  loadModel = vi.fn(async (_opts: { modelPath: string }) => this.model)
  dispose = vi.fn(async () => {
    this.disposed = true
  })
}

class FakeBinding implements NodeLlamaCppBinding {
  llama: FakeLlama
  model: FakeModel
  session: FakeSession
  getLlama = vi.fn(async (_opts: { gpu: false | 'auto'; buildTarget: string }) => this.llama)

  constructor(tokens: string[], sessionOpts: { blockUntilAbort?: boolean } = {}) {
    this.session = new FakeSession(tokens, sessionOpts)
    this.model = new FakeModel(this.session)
    this.llama = new FakeLlama(this.model)
  }
}

const loadOpts = (overrides: Partial<LoadOptions> = {}): LoadOptions => ({
  modelPath: '/models/' + MODEL_CATALOG['top-q4'].filename,
  tier: 'top-q4',
  buildTarget: 'noavx2',
  ...overrides,
})

describe('NodeLlamaCppEngine.load', () => {
  it('hard-blocks an insufficient tier without ever touching the binding (RAM guard)', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1]) })

    await expect(
      engine.load(loadOpts({ tier: 'insufficient' as never })),
    ).rejects.toMatchObject({ code: 'RAM_INSUFFICIENT' })

    expect(binding.getLlama).not.toHaveBeenCalled()
    expect(binding.llama.loadModel).not.toHaveBeenCalled()
  })

  it('loads a runnable tier through the binding and reports load duration from the clock', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([100, 400]) })

    const result = await engine.load(loadOpts({ tier: 'top-q4', buildTarget: 'noavx2' }))

    expect(binding.getLlama).toHaveBeenCalledWith({ gpu: false, buildTarget: 'noavx2' })
    expect(binding.llama.loadModel).toHaveBeenCalledWith({
      modelPath: '/models/' + MODEL_CATALOG['top-q4'].filename,
    })
    expect(result.tier).toBe('top-q4')
    expect(result.loadDurationMs).toBe(300)
  })

  it('rejects a second load with ALREADY_LOADED', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1, 2, 3]) })
    await engine.load(loadOpts())
    await expect(engine.load(loadOpts())).rejects.toMatchObject({ code: 'ALREADY_LOADED' })
  })

  it('wraps a binding failure into LOAD_FAILED, preserving the original message', async () => {
    const binding = new FakeBinding(['x'])
    binding.getLlama = vi.fn(async () => {
      throw new Error('native init boom')
    })
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1]) })

    await expect(engine.load(loadOpts())).rejects.toMatchObject({
      code: 'LOAD_FAILED',
      message: expect.stringContaining('native init boom'),
    })
  })
})

describe('NodeLlamaCppEngine.prompt', () => {
  it('rejects with NOT_LOADED before a model is loaded', async () => {
    const engine = new NodeLlamaCppEngine(new FakeBinding(['x']), { clock: makeClock([0]) })
    await expect(engine.prompt({ requestId: 'r1', prompt: 'hi' })).rejects.toMatchObject({
      code: 'NOT_LOADED',
    })
    await expect(engine.prompt({ requestId: 'r1', prompt: 'hi' })).rejects.toBeInstanceOf(LlmEngineError)
  })

  it('wraps a non-abort generation failure into LOAD_FAILED', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1, 2]) })
    await engine.load(loadOpts())
    binding.session.prompt = async () => {
      throw new Error('native generation boom')
    }

    await expect(engine.prompt({ requestId: 'r5', prompt: 'hi' })).rejects.toMatchObject({
      code: 'LOAD_FAILED',
      message: expect.stringContaining('native generation boom'),
    })
  })

  it('rejects with INVALID_REQUEST when maxTokens exceeds the configured ceiling', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1, 2]) })
    await engine.load(loadOpts())

    await expect(
      engine.prompt({ requestId: 'r6', prompt: 'hi', maxTokens: MAX_PROMPT_MAX_TOKENS + 1 }),
    ).rejects.toMatchObject({ code: 'INVALID_REQUEST' })
  })

  it('rejects with INVALID_REQUEST for a non-finite or negative maxTokens (NaN/Infinity/negative bypass)', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1, 2]) })
    await engine.load(loadOpts())

    for (const bad of [NaN, Infinity, -Infinity, -1]) {
      await expect(
        engine.prompt({ requestId: 'r-bad', prompt: 'hi', maxTokens: bad }),
      ).rejects.toMatchObject({ code: 'INVALID_REQUEST' })
    }
  })

  it('rejects with INVALID_REQUEST when prompt exceeds MAX_PROMPT_LENGTH', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1, 2]) })
    await engine.load(loadOpts())

    const tooLong = 'x'.repeat(MAX_PROMPT_LENGTH + 1)
    await expect(engine.prompt({ requestId: 'r7', prompt: tooLong })).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
    })
  })

  it('rejects with INVALID_REQUEST when context exceeds MAX_CONTEXT_LENGTH', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1, 2]) })
    await engine.load(loadOpts())

    const tooLong = 'x'.repeat(MAX_CONTEXT_LENGTH + 1)
    await expect(engine.prompt({ requestId: 'r8', prompt: 'hi', context: tooLong })).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
    })
  })

  it('aggregates tokens and computes metrics from clock deltas', async () => {
    const binding = new FakeBinding(['Hel', 'lo', ' TX'])
    // load: [10, 20]; prompt: start 1000, first token 1200, end 5000.
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([10, 20, 1000, 1200, 5000]) })
    await engine.load(loadOpts())

    const result = await engine.prompt({ requestId: 'r1', prompt: 'hi' })

    expect(result.text).toBe('Hello TX')
    expect(result.aborted).toBe(false)
    expect(result.metrics.tokenCount).toBe(3)
    expect(result.metrics.firstTokenLatencyMs).toBe(200)
    expect(result.metrics.totalDurationMs).toBe(4000)
  })
})

describe('NodeLlamaCppEngine.promptStreaming', () => {
  it('forwards tokens to onToken in order and captures first-token latency', async () => {
    const binding = new FakeBinding(['A', 'B', 'C'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1, 2000, 2300, 9000]) })
    await engine.load(loadOpts())

    const received: string[] = []
    const result = await engine.promptStreaming({ requestId: 'r2', prompt: 'go' }, (chunk) => {
      expect(chunk.requestId).toBe('r2')
      received.push(chunk.token)
    })

    expect(received).toEqual(['A', 'B', 'C'])
    expect(result.text).toBe('ABC')
    expect(result.metrics.firstTokenLatencyMs).toBe(300)
  })
})

describe('NodeLlamaCppEngine.abort', () => {
  it('flips the session abort signal and resolves the in-flight prompt as aborted', async () => {
    const binding = new FakeBinding(['partial'], { blockUntilAbort: true })
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1, 100, 150, 400]) })
    await engine.load(loadOpts())

    const received: string[] = []
    const pending = engine.promptStreaming({ requestId: 'r3', prompt: 'go' }, (c) => received.push(c.token))

    engine.abort('r3')
    const result = await pending

    expect(binding.session.lastSignal?.aborted).toBe(true)
    expect(result.aborted).toBe(true)
    expect(result.text).toBe('partial')
    expect(received).toEqual(['partial'])
  })
})

describe('NodeLlamaCppEngine.unload', () => {
  it('disposes the model and llama, and subsequent prompts report NOT_LOADED', async () => {
    const binding = new FakeBinding(['x'])
    const engine = new NodeLlamaCppEngine(binding, { clock: makeClock([0, 1]) })
    await engine.load(loadOpts())

    await engine.unload()

    expect(binding.model.dispose).toHaveBeenCalled()
    expect(binding.llama.dispose).toHaveBeenCalled()
    await expect(engine.prompt({ requestId: 'r4', prompt: 'hi' })).rejects.toMatchObject({
      code: 'NOT_LOADED',
    })
  })
})
