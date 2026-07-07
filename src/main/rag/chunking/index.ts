// Public surface of the TASK-009 chunking module. TASK-010 consumes the chunk
// types (from src/shared/rag) and calls chunkDocument to turn ingested
// documents into embeddable, self-identifying chunks.

export { chunkDocument, type ChunkDocumentOptions } from './chunkDocument'
export { chunkStatute } from './statuteChunker'
export { chunkCaselaw } from './caselawChunker'
export { MetadataContextSummarizer } from './metadataContextSummarizer'
export { DEFAULT_CHUNKING_OPTIONS, type ChunkingOptions } from './options'

// Re-export the shared chunk contract for convenience.
export type {
  Chunk,
  ChunkMetadata,
  CharSpan,
  ChunkLevel,
} from '../../../shared/rag/chunk'
export type {
  ContextSummarizer,
  ContextSummarizerInput,
} from '../../../shared/rag/contextSummarizer'
