import { describe, it, expect, vi } from 'vitest'
import {
  createLlmAnswerGeneration,
  type StreamingLlm,
} from '../../../../src/main/rag/orchestrator/llmAnswerGeneration'
import type { PromptRequest, PromptResult, TokenChunk } from '../../../../src/shared/llm/types'

function fakeLlm(tokens: string[]): StreamingLlm & {
  load: ReturnType<typeof vi.fn>
  abort: ReturnType<typeof vi.fn>
} {
  return {
    load: vi.fn().mockResolvedValue({ tier: 'top-q4', modelPath: '/m', contextSize: 4096, loadDurationMs: 1 }),
    abort: vi.fn(),
    promptStreaming: vi.fn(
      async (request: PromptRequest, onToken: (chunk: TokenChunk) => void): Promise<PromptResult> => {
        for (const token of tokens) onToken({ requestId: request.requestId, token })
        return {
          requestId: request.requestId,
          text: tokens.join(''),
          metrics: { firstTokenLatencyMs: 5, totalDurationMs: 10, tokenCount: tokens.length },
          aborted: false,
        }
      },
    ),
  }
}

describe('createLlmAnswerGeneration', () => {
  it('loads the model once and reuses it across generations (load-once guard)', async () => {
    const llm = fakeLlm(['a', 'b'])
    const generation = createLlmAnswerGeneration({ llm })

    await generation.generate({ requestId: 'r1', prompt: 'p' }, () => {})
    await generation.generate({ requestId: 'r2', prompt: 'p' }, () => {})

    expect(llm.load).toHaveBeenCalledTimes(1)
  })

  it('streams cumulative text to onToken and returns the full generated text', async () => {
    const llm = fakeLlm(['Voluntary ', 'act ', 'required.'])
    const generation = createLlmAnswerGeneration({ llm })

    const cumulative: string[] = []
    const { text } = await generation.generate({ requestId: 'r1', prompt: 'p' }, (t) => cumulative.push(t))

    expect(cumulative).toEqual(['Voluntary ', 'Voluntary act ', 'Voluntary act required.'])
    expect(text).toBe('Voluntary act required.')
  })

  it('passes the prompt through to the LLM request', async () => {
    const llm = fakeLlm(['x'])
    const generation = createLlmAnswerGeneration({ llm })

    await generation.generate({ requestId: 'r1', prompt: 'the grounded prompt' }, () => {})

    expect(llm.promptStreaming).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'r1', prompt: 'the grounded prompt' }),
      expect.any(Function),
    )
  })

  it('forwards abort to the underlying LLM by requestId', () => {
    const llm = fakeLlm(['x'])
    const generation = createLlmAnswerGeneration({ llm })

    generation.abort('r1')

    expect(llm.abort).toHaveBeenCalledWith('r1')
  })
})
