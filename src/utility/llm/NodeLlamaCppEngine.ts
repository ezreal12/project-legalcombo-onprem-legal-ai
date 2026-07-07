// LlmEngine implementation over the mockable NodeLlamaCppBinding seam.
// Never imports node-llama-cpp — the real binding is injected at the utility
// entry point. Enforces the RAM hard-block, streams tokens, captures first-token
// latency via an injected clock, and supports cooperative abort.

import type { ChatSessionHandle, LlamaHandle, ModelHandle, NodeLlamaCppBinding } from './binding'
import { MODEL_CATALOG } from '../../shared/llm/modelCatalog'
import {
  LlmEngineError,
  MAX_PROMPT_MAX_TOKENS,
  type LlmEngine,
  type LoadOptions,
  type LoadResult,
  type ModelTier,
  type PromptRequest,
  type PromptResult,
  type TokenChunk,
} from '../../shared/llm/types'

const DEFAULT_CONTEXT_SIZE = 4096

const RAM_INSUFFICIENT_MESSAGE =
  '사용 가능한 메모리가 부족하여 AI 모델을 실행할 수 없습니다. 메모리를 확보한 뒤 다시 시도하세요.'

export interface EngineDeps {
  clock: () => number
}

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError'
}

export class NodeLlamaCppEngine implements LlmEngine {
  private llama?: LlamaHandle
  private model?: ModelHandle
  private session?: ChatSessionHandle
  private readonly inflight = new Map<string, AbortController>()

  constructor(
    private readonly binding: NodeLlamaCppBinding,
    private readonly deps: EngineDeps,
  ) {}

  async load(options: LoadOptions): Promise<LoadResult> {
    if (this.session) {
      throw new LlmEngineError('ALREADY_LOADED', 'A model is already loaded; call unload() first.')
    }
    // Runtime RAM hard-block: the tier value crosses an untyped process boundary,
    // so guard defensively and NEVER touch the binding for an unrunnable tier.
    const tier = options.tier as ModelTier
    if (tier === 'insufficient' || !(tier in MODEL_CATALOG)) {
      throw new LlmEngineError(
        'RAM_INSUFFICIENT',
        `Refusing to load model for tier "${tier}".`,
        RAM_INSUFFICIENT_MESSAGE,
      )
    }

    const start = this.deps.clock()
    try {
      const llama = await this.binding.getLlama({ gpu: false, buildTarget: options.buildTarget })
      const model = await llama.loadModel({ modelPath: options.modelPath })
      const contextSize = options.contextSize ?? DEFAULT_CONTEXT_SIZE
      const session = await model.createChatSession({ contextSize })

      this.llama = llama
      this.model = model
      this.session = session

      return {
        tier,
        modelPath: options.modelPath,
        contextSize,
        loadDurationMs: this.deps.clock() - start,
      }
    } catch (err) {
      if (err instanceof LlmEngineError) throw err
      throw new LlmEngineError('LOAD_FAILED', `Model load failed: ${(err as Error).message}`)
    }
  }

  prompt(request: PromptRequest): Promise<PromptResult> {
    return this.run(request)
  }

  promptStreaming(request: PromptRequest, onToken: (chunk: TokenChunk) => void): Promise<PromptResult> {
    return this.run(request, onToken)
  }

  abort(requestId: string): void {
    this.inflight.get(requestId)?.abort()
  }

  async unload(): Promise<void> {
    for (const controller of this.inflight.values()) controller.abort()
    this.inflight.clear()
    await this.model?.dispose()
    await this.llama?.dispose()
    this.session = undefined
    this.model = undefined
    this.llama = undefined
  }

  private async run(
    request: PromptRequest,
    forward?: (chunk: TokenChunk) => void,
  ): Promise<PromptResult> {
    const session = this.session
    if (!session) {
      throw new LlmEngineError('NOT_LOADED', 'No model loaded; call load() first.')
    }
    if (request.maxTokens !== undefined && (request.maxTokens <= 0 || request.maxTokens > MAX_PROMPT_MAX_TOKENS)) {
      throw new LlmEngineError(
        'INVALID_REQUEST',
        `maxTokens must be between 1 and ${MAX_PROMPT_MAX_TOKENS} (got ${request.maxTokens}).`,
      )
    }

    const controller = new AbortController()
    this.inflight.set(request.requestId, controller)

    const start = this.deps.clock()
    let firstTokenLatencyMs = 0
    let tokenCount = 0
    let accumulated = ''

    const onToken = (token: string): void => {
      if (tokenCount === 0) {
        firstTokenLatencyMs = this.deps.clock() - start
      }
      tokenCount += 1
      accumulated += token
      forward?.({ requestId: request.requestId, token })
    }

    const promptText = request.context ? `${request.context}\n\n${request.prompt}` : request.prompt

    try {
      const text = await session.prompt(promptText, {
        onToken,
        signal: controller.signal,
        maxTokens: request.maxTokens,
      })
      return this.buildResult(request.requestId, text, false, start, firstTokenLatencyMs, tokenCount)
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) {
        // Abort is cooperative: surface whatever partial text streamed so far.
        return this.buildResult(request.requestId, accumulated, true, start, firstTokenLatencyMs, tokenCount)
      }
      throw new LlmEngineError('LOAD_FAILED', `Generation failed: ${(err as Error).message}`)
    } finally {
      this.inflight.delete(request.requestId)
    }
  }

  private buildResult(
    requestId: string,
    text: string,
    aborted: boolean,
    start: number,
    firstTokenLatencyMs: number,
    tokenCount: number,
  ): PromptResult {
    return {
      requestId,
      text,
      aborted,
      metrics: {
        firstTokenLatencyMs,
        totalDurationMs: this.deps.clock() - start,
        tokenCount,
      },
    }
  }
}
