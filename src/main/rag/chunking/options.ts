// Chunk-size budget. NOTE: this is a CHARACTER budget, not a token budget — no
// tokenizer is wired at this layer, so these are a documented approximation
// (~4 chars/token for English legal prose). TASK-010 owns embedding and may
// refine against the real tokenizer.

export interface ChunkingOptions {
  /** Preferred child size; sentence/sibling packing aims for this. */
  targetChars: number
  /** Hard cap; a unit larger than this is split further (recursion/sentences). */
  maxChars: number
  /** Below this a child is "small" and may be packed with a sibling. */
  minChars: number
}

export const DEFAULT_CHUNKING_OPTIONS: ChunkingOptions = {
  targetChars: 1000,
  maxChars: 1800,
  minChars: 350,
}
