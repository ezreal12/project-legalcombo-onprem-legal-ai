// Thin protocol router running inside the utility process. Translates inbound
// RequestMessages into engine calls and streams token/result/error responses
// back over the Transport. Dispatch logic is unit-tested with a fake engine +
// fake transport; the real wiring (binding, port) lives in host.ts.

import type { Transport } from '../../shared/llm/transport'
import { isRequestMessage, type RequestMessage } from '../../shared/llm/protocol'
import {
  LlmEngineError,
  type EmbeddingEngine,
  type LlmEngine,
  type TokenChunk,
} from '../../shared/llm/types'

export class LlmHost {
  constructor(
    private readonly transport: Transport,
    private readonly engine: LlmEngine,
    private readonly embeddingEngine: EmbeddingEngine,
  ) {}

  start(): void {
    this.transport.onMessage((raw) => {
      if (isRequestMessage(raw)) {
        void this.dispatch(raw)
      }
    })
    this.transport.post({ type: 'ready' })
  }

  private async dispatch(msg: RequestMessage): Promise<void> {
    try {
      switch (msg.type) {
        case 'load':
          this.postResult(msg.id, await this.engine.load(msg.options))
          break
        case 'loadEmbedding':
          await this.embeddingEngine.load(msg.options)
          this.postResult(msg.id, null)
          break
        case 'prompt':
          this.postResult(msg.id, await this.engine.prompt(msg.request))
          break
        case 'promptStreaming':
          this.postResult(
            msg.id,
            await this.engine.promptStreaming(msg.request, (chunk: TokenChunk) => {
              this.transport.post({ type: 'token', requestId: chunk.requestId, token: chunk.token })
            }),
          )
          break
        case 'embed':
          this.postResult(msg.id, await this.embeddingEngine.embed(msg.request))
          break
        case 'unload':
          await Promise.all([this.engine.unload(), this.embeddingEngine.unload()])
          this.postResult(msg.id, null)
          break
        case 'abort':
          // Fire-and-forget: the in-flight prompt resolves aborted on its own id.
          this.engine.abort(msg.requestId)
          break
      }
    } catch (err) {
      this.postError(msg.id, err)
    }
  }

  private postResult(id: string, result: unknown): void {
    this.transport.post({ type: 'result', id, result })
  }

  private postError(id: string, err: unknown): void {
    if (err instanceof LlmEngineError) {
      this.transport.post({ type: 'error', id, code: err.code, message: err.message, userMessage: err.userMessage })
    } else {
      this.transport.post({ type: 'error', id, code: 'LOAD_FAILED', message: (err as Error).message })
    }
  }
}
