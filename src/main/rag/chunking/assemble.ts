// Shared chunk assembly. This is the SINGLE seam that turns a computed
// character span into a Chunk, so two invariants are enforced in exactly one
// place for both corpora:
//   1. chunk.text === fullText.slice(span.start, span.end)  (the offset anchor)
//   2. contextualText === contextSummary + '\n\n' + text    (what TASK-010
//      embeds), which prepends the summary WITHOUT touching `span`.

import type { Chunk, CharSpan, ChunkLevel, ChunkMetadata } from '../../../shared/rag/chunk'
import type { CorpusType } from '../../../shared/ingestion/document'
import type { ContextSummarizer } from '../../../shared/rag/contextSummarizer'

// A computed sub-range of a document's fullText, with its structural path label
// (e.g. '(a)(1)' for statutes; undefined when the parent has no inner structure).
export interface ChunkUnit {
  start: number
  end: number
  path?: string
}

export interface AssembleParams {
  id: string
  documentId: string
  parentId: string | null
  level: ChunkLevel
  corpusType: CorpusType
  fullText: string
  span: CharSpan
  metadata: ChunkMetadata
  localPath?: string
  summarizer: ContextSummarizer
}

export async function assembleChunk(params: AssembleParams): Promise<Chunk> {
  const { fullText, span, metadata, localPath, summarizer } = params
  // The offset anchor is authoritative: text is derived from the span, never
  // searched for. Callers record spans by walking fullText as they cut.
  const text = fullText.slice(span.start, span.end)
  const contextSummary = await summarizer.summarize({ metadata, text, localPath })
  return {
    id: params.id,
    documentId: params.documentId,
    parentId: params.parentId,
    level: params.level,
    corpusType: params.corpusType,
    text,
    span,
    contextSummary,
    contextualText: `${contextSummary}\n\n${text}`,
    metadata,
  }
}
