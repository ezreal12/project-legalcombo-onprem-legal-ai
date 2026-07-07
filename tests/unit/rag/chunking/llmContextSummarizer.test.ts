import { describe, it, expect } from 'vitest'
import {
  buildContextPrompt,
  LlmContextSummarizer,
} from '../../../../src/main/rag/chunking/llmContextSummarizer'
import type { ChunkMetadata } from '../../../../src/shared/rag/chunk'
import type { ContextSummarizerInput } from '../../../../src/shared/rag/contextSummarizer'
import type {
  LlmEngine,
  PromptRequest,
  PromptResult,
} from '../../../../src/shared/llm/types'
import { MAX_PROMPT_MAX_TOKENS } from '../../../../src/shared/llm/types'

const statuteMeta: ChunkMetadata = {
  corpusType: 'statute',
  jurisdiction: 'us-tx',
  documentId: 'statute-PE-2.05',
  documentTitle: 'PRESUMPTION',
  versionTag: 'tlc-2025-07-01',
  effectiveDate: '2005-09-01',
  citations: [],
  anchorLabel: 'Texas PENAL CODE Sec. 2.05',
  sectionNumber: '2.05',
  structure: { code: 'PE', codeName: 'PENAL CODE', chapter: 'CHAPTER 2. BURDEN OF PROOF' },
  repealed: false,
}

const input: ContextSummarizerInput = {
  metadata: statuteMeta,
  text: '(a) Except as provided by Subsection (b), when this code establishes a presumption...',
  localPath: '(a)',
}

// Records the request; returns a canned generation. No model, no native binary.
class FakeEngine implements LlmEngine {
  lastRequest?: PromptRequest
  async load() {
    return { tier: 'top-q4' as const, modelPath: '', contextSize: 0, loadDurationMs: 0 }
  }
  async prompt(request: PromptRequest): Promise<PromptResult> {
    this.lastRequest = request
    return {
      requestId: request.requestId,
      text: '  This passage is from Texas Penal Code Section 2.05(a) on presumptions.  ',
      metrics: { firstTokenLatencyMs: 0, totalDurationMs: 0, tokenCount: 0 },
      aborted: false,
    }
  }
  async promptStreaming(request: PromptRequest): Promise<PromptResult> {
    return this.prompt(request)
  }
  async unload() {}
  abort() {}
}

describe('buildContextPrompt (pure)', () => {
  it('embeds the document identity, the local path, and the chunk text', () => {
    const prompt = buildContextPrompt(input)
    expect(prompt).toContain('PENAL CODE')
    expect(prompt).toContain('2.05')
    expect(prompt).toContain('(a)')
    expect(prompt).toContain(input.text)
  })

  it('instructs the model to produce a short identifying context blurb', () => {
    const prompt = buildContextPrompt(input).toLowerCase()
    expect(prompt).toContain('context')
  })

  it('is a deterministic pure function of its input', () => {
    expect(buildContextPrompt(input)).toBe(buildContextPrompt(input))
  })
})

describe('LlmContextSummarizer (thin adapter)', () => {
  it('prompts the engine with the built prompt and returns the trimmed generation', async () => {
    const engine = new FakeEngine()
    const summarizer = new LlmContextSummarizer(engine)

    const summary = await summarizer.summarize(input)

    expect(engine.lastRequest?.prompt).toBe(buildContextPrompt(input))
    expect(summary).toBe('This passage is from Texas Penal Code Section 2.05(a) on presumptions.')
  })

  it('bounds the requested generation length', async () => {
    const engine = new FakeEngine()
    await new LlmContextSummarizer(engine).summarize(input)
    expect(engine.lastRequest?.maxTokens).toBeGreaterThan(0)
    expect(engine.lastRequest!.maxTokens!).toBeLessThanOrEqual(MAX_PROMPT_MAX_TOKENS)
  })

  it('gives each request a distinct id', async () => {
    const engine = new FakeEngine()
    const summarizer = new LlmContextSummarizer(engine)
    await summarizer.summarize(input)
    const first = engine.lastRequest!.requestId
    await summarizer.summarize(input)
    const second = engine.lastRequest!.requestId
    expect(first).not.toBe(second)
  })
})
