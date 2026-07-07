// OPTIONAL, NOT WIRED BY DEFAULT. This is the LLM drop-in for the Contextual
// Retrieval seam: an alternative ContextSummarizer that asks a real model to
// write the identifying blurb instead of composing it from metadata.
//
// It is deliberately split into two pieces so the whole thing is unit-testable
// WITHOUT a GGUF model (none exists in this environment):
//   - buildContextPrompt: a PURE prompt builder (no engine, no IO), and
//   - LlmContextSummarizer: a THIN adapter that hands the prompt to any
//     LlmEngine and returns the trimmed generation.
// To enable it, construct one with a loaded engine and pass it to chunkDocument
// via `{ summarizer }`. The deterministic MetadataContextSummarizer remains the
// default precisely because it needs no model and runs everywhere.

import type {
  ContextSummarizer,
  ContextSummarizerInput,
} from '../../../shared/rag/contextSummarizer'
import {
  MAX_PROMPT_MAX_TOKENS,
  type LlmEngine,
} from '../../../shared/llm/types'

// Small cap: a context blurb is one or two sentences, so we never need many
// tokens, and we stay within the engine's hard MAX_PROMPT_MAX_TOKENS bound.
const CONTEXT_SUMMARY_MAX_TOKENS = Math.min(128, MAX_PROMPT_MAX_TOKENS)

// A compact identity line built from metadata, giving the model the facts it
// needs to write an accurate, non-hallucinated blurb.
function identityLine(input: ContextSummarizerInput): string {
  const { metadata, localPath } = input
  const fields: string[] = [`Corpus: ${metadata.corpusType}`, `Title: ${metadata.documentTitle}`]
  if (metadata.sectionNumber) fields.push(`Section: ${metadata.sectionNumber}`)
  if (metadata.structure?.codeName) fields.push(`Code: ${metadata.structure.codeName}`)
  if (metadata.structure?.chapter) fields.push(`Chapter: ${metadata.structure.chapter}`)
  if (metadata.court) fields.push(`Court: ${metadata.court}`)
  if (metadata.citations.length > 0) fields.push(`Citations: ${metadata.citations.join('; ')}`)
  if (metadata.effectiveDate) fields.push(`Date: ${metadata.effectiveDate}`)
  if (localPath) fields.push(`Subsection: ${localPath}`)
  return fields.join('\n')
}

export function buildContextPrompt(input: ContextSummarizerInput): string {
  return [
    'You are labeling a legal-document excerpt for retrieval.',
    'Using only the metadata and excerpt below, write a single short sentence of',
    'context that identifies the source document and where this excerpt sits in it.',
    'Do not add facts that are not present. Output only the sentence.',
    '',
    '## Document metadata',
    identityLine(input),
    '',
    '## Excerpt',
    input.text,
  ].join('\n')
}

export class LlmContextSummarizer implements ContextSummarizer {
  private counter = 0

  constructor(private readonly engine: LlmEngine) {}

  async summarize(input: ContextSummarizerInput): Promise<string> {
    const result = await this.engine.prompt({
      requestId: `ctx-${this.counter++}`,
      prompt: buildContextPrompt(input),
      maxTokens: CONTEXT_SUMMARY_MAX_TOKENS,
    })
    return result.text.trim()
  }
}
