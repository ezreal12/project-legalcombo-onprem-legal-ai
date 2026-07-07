// Corpus-dispatching entry point for TASK-009. Routes an IngestedDocument to
// the deterministic statute chunker or the heuristic caselaw chunker, wiring
// the offline MetadataContextSummarizer and the default char budget unless the
// caller overrides them.
//
// The `summarizer` option is the Contextual Retrieval seam: pass an
// LLM-backed ContextSummarizer here (see llmContextSummarizer.ts) to swap the
// deterministic default for model-generated summaries — no other change needed.

import type { Chunk } from '../../../shared/rag/chunk'
import type { IngestedDocument } from '../../../shared/ingestion/document'
import type { ContextSummarizer } from '../../../shared/rag/contextSummarizer'
import { DEFAULT_CHUNKING_OPTIONS, type ChunkingOptions } from './options'
import { MetadataContextSummarizer } from './metadataContextSummarizer'
import { chunkStatute } from './statuteChunker'
import { chunkCaselaw } from './caselawChunker'

export interface ChunkDocumentOptions {
  /** Char-budget overrides; defaults to DEFAULT_CHUNKING_OPTIONS. */
  chunking?: ChunkingOptions
  /** Context summarizer; defaults to the deterministic MetadataContextSummarizer. */
  summarizer?: ContextSummarizer
}

export function chunkDocument(
  doc: IngestedDocument,
  options: ChunkDocumentOptions = {},
): Promise<Chunk[]> {
  const summarizer = options.summarizer ?? new MetadataContextSummarizer()
  const chunking = options.chunking ?? DEFAULT_CHUNKING_OPTIONS

  return doc.corpusType === 'statute'
    ? chunkStatute(doc, summarizer, chunking)
    : chunkCaselaw(doc, summarizer, chunking)
}
