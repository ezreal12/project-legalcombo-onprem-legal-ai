// Simple, structure-agnostic chunker for uploaded matter documents (TASK-021).
//
// Matter documents are user uploads (PDF/DOCX) with no reliable legal structure
// and are low-volume, so — per the task's explicit "simplify" instruction — this
// deliberately reuses only the low-level span primitives (sentenceWindows + pack)
// rather than the corpus-aware chunkDocument pipeline (parent/child, statute
// enumeration, context summaries) that caselaw/statute ingestion needs.
//
// The offset-anchor invariant from the chunking module is preserved: chunk text
// is derived from a char span (never searched back into the document), and chunks
// tile the document GAPLESSLY so every span round-trips.

import type { CharSpan } from '../../shared/rag/chunk'
import { DEFAULT_CHUNKING_OPTIONS, type ChunkingOptions } from '../rag/chunking/options'
import { sentenceWindows, pack } from '../rag/chunking/windows'

export interface MatterChunk {
  /** 0-based position of this chunk within the document. */
  ordinal: number
  /** The chunk text — always exactly `fullText.slice(span.start, span.end)`. */
  content: string
  /** The chunk's character range within the source document. */
  span: CharSpan
}

/**
 * Split a document's extracted plain text into gapless, sentence-aligned chunks.
 * Returns `[]` for empty or whitespace-only input (nothing worth indexing).
 */
export function chunkMatterText(
  fullText: string,
  options: ChunkingOptions = DEFAULT_CHUNKING_OPTIONS,
): MatterChunk[] {
  if (fullText.trim().length === 0) return []

  const units = pack(sentenceWindows(fullText, 0, fullText.length, undefined, options), options)
  return units.map((unit, ordinal) => ({
    ordinal,
    content: fullText.slice(unit.start, unit.end),
    span: { start: unit.start, end: unit.end },
  }))
}
