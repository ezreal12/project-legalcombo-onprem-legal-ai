// Adapts the TASK-012 LlmService to the orchestrator's AnswerGeneration seam.
// It owns the load-once guard (the model is loaded lazily on the first question,
// then reused) and converts the LLM's incremental token stream into the CUMULATIVE
// text the UI renders. Lives in main only — the renderer never imports this.

import type { PromptRequest, PromptResult, TokenChunk } from '../../../shared/llm/types'
import { MAX_PROMPT_MAX_TOKENS } from '../../../shared/llm/types'
import type { AnswerGeneration } from './researchOrchestrator'

/** The minimal LlmService surface this adapter needs (satisfied by `LlmService`). */
export interface StreamingLlm {
  load(): Promise<unknown>
  promptStreaming(
    request: PromptRequest,
    onToken: (chunk: TokenChunk) => void,
  ): Promise<PromptResult>
  abort(requestId: string): void
}

export interface LlmAnswerGenerationOptions {
  llm: StreamingLlm
  /** Generation length cap; defaults to the shared hard ceiling. */
  maxTokens?: number
}

/** An {@link AnswerGeneration} that can also abort the in-flight generation. */
export interface AbortableAnswerGeneration extends AnswerGeneration {
  abort(requestId: string): void
}

/**
 * Build the LLM-backed answer generator. The first `generate` call loads the
 * model; subsequent calls reuse it (the guard caches the load promise so a
 * concurrent first pair still loads once). Tokens are accumulated so `onToken`
 * always receives the full answer-so-far — the first call marks prefill-complete.
 */
export function createLlmAnswerGeneration(
  options: LlmAnswerGenerationOptions,
): AbortableAnswerGeneration {
  const { llm, maxTokens = MAX_PROMPT_MAX_TOKENS } = options
  let loaded: Promise<unknown> | undefined

  const ensureLoaded = (): Promise<unknown> => (loaded ??= llm.load())

  return {
    async generate({ requestId, prompt }, onToken) {
      await ensureLoaded()
      let cumulative = ''
      const result = await llm.promptStreaming({ requestId, prompt, maxTokens }, (chunk) => {
        cumulative += chunk.token
        onToken(cumulative)
      })
      return { text: result.text }
    },
    abort(requestId) {
      llm.abort(requestId)
    },
  }
}
