// Shared retrieval contract produced by TASK-010 (embedding + LanceDB hybrid
// index) and consumed downstream by M3 (answer generation, citation UI). PURE
// TYPES ONLY — no runtime code, safe under isolatedModules in both tsconfig
// projects, importable by the renderer.
//
// A `RetrievalHit` is the normalized shape of one hybrid-search result: the
// LanceDB row projected back to the fields the answer/citation layer needs,
// plus the fused relevance `score`. This is deliberately corpus-agnostic so the
// future sqlite-vec matter retriever (private matters) can implement the same
// `Retriever` contract.

import type { ChunkLevel } from './chunk'
import type { ChunkMetadata } from './chunk'

export interface RetrievalHit {
  /** The chunk id (unique within the build being queried). */
  id: string
  /** Fused hybrid relevance score (higher = more relevant). */
  score: number
  /** Verbatim source slice — what gets shown / cited. */
  text: string
  /** Full citation/anchor metadata carried from the chunk. */
  metadata: ChunkMetadata
  /** null for a parent hit; the parent chunk id for a child hit (parent expansion). */
  parentId: string | null
  level: ChunkLevel
}

export interface HybridSearchOptions {
  /** Max hits to return. */
  limit?: number
}

export interface Retriever {
  search(query: string, options?: HybridSearchOptions): Promise<RetrievalHit[]>
}
