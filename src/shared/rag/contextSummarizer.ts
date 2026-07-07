// The Contextual Retrieval summarizer seam. A summarizer turns a chunk (plus
// its document metadata) into a short blurb that identifies the source document
// and the chunk's position within it, which is prepended to the chunk before
// embedding to reduce retrieval failure.
//
// `summarize` is async and returns a plain string so that a future LLM-backed
// summarizer (see src/main/rag/chunking/llmContextSummarizer.ts) is a DROP-IN
// replacement for the deterministic default: the shape intentionally mirrors
// LlmEngine.prompt()'s Promise-returning contract. PURE TYPES ONLY.

import type { ChunkMetadata } from './chunk'

export interface ContextSummarizerInput {
  /** Metadata of the chunk being summarized (and its source document). */
  metadata: ChunkMetadata
  /** The chunk's verbatim text. */
  text: string
  /** Human label for the chunk's local position within its parent, e.g.
   *  '(a)(1)' for a statute subsection or 'part II' for an opinion section;
   *  undefined when the parent has no internal structure. */
  localPath?: string
}

export interface ContextSummarizer {
  summarize(input: ContextSummarizerInput): Promise<string>
}
