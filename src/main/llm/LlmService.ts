// Main-side orchestrator/client for the LLM utility process.
// Performs RAM/CPU gating BEFORE any model load, then correlates request/response
// messages over an injected Transport. The Transport factory is injected so tests
// use an in-memory fake instead of a real utilityProcess + MessagePort.

import type { Transport } from '../../shared/llm/transport'
import {
  isErrorMessage,
  isResultMessage,
  isTokenMessage,
  type RequestMessage,
} from '../../shared/llm/protocol'
import {
  ENGINE_DISCONNECTED_MESSAGE,
  LlmEngineError,
  RAM_INSUFFICIENT_MESSAGE,
  type EmbedRequest,
  type EmbedResult,
  type LoadResult,
  type PromptRequest,
  type PromptResult,
  type TokenChunk,
} from '../../shared/llm/types'
import { selectModelTier, type MemoryInfo } from '../../shared/llm/hardwareTier'
import { resolveBuildTarget, type CpuFeatures } from '../../shared/llm/cpuFeatures'
import { resolveEmbeddingModelPath, resolveModelPath } from '../../shared/llm/modelCatalog'

export interface LlmServiceDeps {
  /**
   * TASK-005: the transport factory accepts an optional sink for errors the utility
   * process forwards over its plain message channel (see childErrorRouting.ts). It is
   * threaded straight through from {@link LlmServiceDeps.onChildLog} so a real transport
   * (createLlmTransport) can route utility-process crashes to the main error logger.
   */
  createTransport: (onChildLog?: (event: unknown) => void) => Transport
  readMemoryInfo: () => MemoryInfo
  detectCpuFeatures: () => CpuFeatures
  modelsDir: string
  generateId?: () => string
  /** TASK-005: sink for utility-process errors forwarded via the transport factory. */
  onChildLog?: (event: unknown) => void
}

interface Pending {
  resolve: (value: unknown) => void
  reject: (err: unknown) => void
}

export class LlmService {
  private transport?: Transport
  private readonly pending = new Map<string, Pending>()
  private readonly streamHandlers = new Map<string, (chunk: TokenChunk) => void>()
  private seq = 0

  constructor(private readonly deps: LlmServiceDeps) {}

  async load(): Promise<LoadResult> {
    // RAM hard-block happens on the main side, before spawning/loading anything.
    const mem = this.deps.readMemoryInfo()
    const tier = selectModelTier(mem)
    if (tier === 'insufficient') {
      throw new LlmEngineError(
        'RAM_INSUFFICIENT',
        'Available RAM is below the minimum required to run any model tier.',
        RAM_INSUFFICIENT_MESSAGE,
      )
    }
    const buildTarget = resolveBuildTarget(this.deps.detectCpuFeatures())
    const modelPath = resolveModelPath(tier, this.deps.modelsDir)
    return (await this.request({
      type: 'load',
      id: this.nextId(),
      options: { modelPath, tier, buildTarget },
    })) as LoadResult
  }

  async loadEmbedding(): Promise<void> {
    const buildTarget = resolveBuildTarget(this.deps.detectCpuFeatures())
    const modelPath = resolveEmbeddingModelPath(this.deps.modelsDir)
    await this.request({
      type: 'loadEmbedding',
      id: this.nextId(),
      options: { modelPath, buildTarget },
    })
  }

  async prompt(request: PromptRequest): Promise<PromptResult> {
    return (await this.request({ type: 'prompt', id: this.nextId(), request })) as PromptResult
  }

  async promptStreaming(
    request: PromptRequest,
    onToken: (chunk: TokenChunk) => void,
  ): Promise<PromptResult> {
    this.streamHandlers.set(request.requestId, onToken)
    try {
      return (await this.request({ type: 'promptStreaming', id: this.nextId(), request })) as PromptResult
    } finally {
      this.streamHandlers.delete(request.requestId)
    }
  }

  async embed(request: EmbedRequest): Promise<EmbedResult> {
    return (await this.request({ type: 'embed', id: this.nextId(), request })) as EmbedResult
  }

  async unload(): Promise<void> {
    await this.request({ type: 'unload', id: this.nextId() })
  }

  abort(requestId: string): void {
    this.ensureTransport().post({ type: 'abort', id: this.nextId(), requestId } satisfies RequestMessage)
  }

  private request(message: RequestMessage): Promise<unknown> {
    const transport = this.ensureTransport()
    return new Promise((resolve, reject) => {
      this.pending.set(message.id, { resolve, reject })
      transport.post(message)
    })
  }

  private ensureTransport(): Transport {
    if (!this.transport) {
      const transport = this.deps.createTransport(this.deps.onChildLog)
      transport.onMessage((raw) => this.handleMessage(raw))
      transport.onClose(() => this.handleDisconnect())
      this.transport = transport
    }
    return this.transport
  }

  // Fires when the utility process dies/crashes or the port otherwise closes.
  // Without this, every in-flight and future request would hang forever since
  // ensureTransport() would keep posting into a dead transport.
  private handleDisconnect(): void {
    const err = new LlmEngineError(
      'ENGINE_DISCONNECTED',
      'The LLM utility process disconnected before responding.',
      ENGINE_DISCONNECTED_MESSAGE,
    )
    for (const pending of this.pending.values()) pending.reject(err)
    this.pending.clear()
    this.streamHandlers.clear()
    // Drop the dead transport so the next call respawns a fresh one instead of
    // posting into a closed port forever.
    this.transport = undefined
  }

  private handleMessage(raw: unknown): void {
    if (isTokenMessage(raw)) {
      this.streamHandlers.get(raw.requestId)?.({ requestId: raw.requestId, token: raw.token })
      return
    }
    if (isResultMessage(raw)) {
      this.pending.get(raw.id)?.resolve(raw.result)
      this.pending.delete(raw.id)
      return
    }
    if (isErrorMessage(raw)) {
      this.pending.get(raw.id)?.reject(new LlmEngineError(raw.code, raw.message, raw.userMessage))
      this.pending.delete(raw.id)
    }
  }

  private nextId(): string {
    this.seq += 1
    return this.deps.generateId ? this.deps.generateId() : `llm-${this.seq}`
  }
}
