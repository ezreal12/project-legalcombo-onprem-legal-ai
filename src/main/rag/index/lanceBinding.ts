// The mock seam. A thin projection of the @lancedb/lancedb API that the builder
// and retriever actually use. They depend ONLY on these types — never on
// @lancedb/lancedb itself. The single real implementation lives in
// nodeLanceBinding.ts (dynamic import), so the native napi binary only enters
// the process at that one file. Unit tests inject a fake binding (builder) or
// use the real one over a tiny offline temp dataset (retriever). Mirrors
// src/utility/llm/binding.ts.

import type { Schema } from 'apache-arrow'
import type { IvfPqParams } from './indexParams'
import type { IndexRecord } from './lanceSchema'

/** A hybrid (vector + BM25) query fused by reciprocal-rank fusion. */
export interface HybridQuery {
  /** Query embedding (same dim as the indexed vectors). */
  vector: number[]
  /** Raw query text for the BM25/FTS side. */
  text: string
  /** Max fused hits to return. */
  limit: number
}

/** A returned row: the stored columns plus LanceDB's fused `_relevance_score`. */
export type LanceRow = Record<string, unknown> & { _relevance_score?: number }

export interface LanceTable {
  add(records: IndexRecord[]): Promise<void>
  countRows(): Promise<number>
  /** Compact the dataset's on-disk fragments into fewer, larger files. Bulk
   *  inserts write one fragment per add() call; MUST be run once after the
   *  insert loop and before index construction so IVF-PQ training and FTS
   *  building scan a compacted dataset rather than thousands of small
   *  fragments accumulated across the batch loop. */
  compact(): Promise<void>
  /** Build the IVF-PQ ANN index on the vector column (cosine distance). */
  createVectorIndex(column: string, params: IvfPqParams): Promise<void>
  /** Build the BM25 full-text index on a text column. */
  createFtsIndex(column: string): Promise<void>
  /** Vector + FTS hybrid search fused with RRF; rows carry `_relevance_score`. */
  hybridSearch(query: HybridQuery): Promise<LanceRow[]>
  /** Fetch rows by primary id (no scoring). Used for parent-section expansion:
   *  resolving the whole parent chunk of a matched child. Rows lack a
   *  `_relevance_score`; order is not guaranteed and unmatched ids are absent. */
  getByIds(ids: string[]): Promise<LanceRow[]>
}

export interface LanceConnection {
  createTable(name: string, schema: Schema): Promise<LanceTable>
  openTable(name: string): Promise<LanceTable>
  tableNames(): Promise<string[]>
}

export interface LanceBinding {
  /** Open (creating if needed) a LanceDB dataset directory. */
  connect(uri: string): Promise<LanceConnection>
}
