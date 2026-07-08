// Live query-time retrieval: resolve the current index via current.json, embed
// the query, run LanceDB hybrid (vector + BM25, RRF-fused) search, and
// normalize rows to the shared RetrievalHit contract for M3. Depends only on
// the injected EmbeddingEngine + LanceBinding seams, so it is testable offline
// (the unit test uses a deterministic embedder over a tiny real dataset).

import type { EmbeddingEngine } from '../../../shared/llm/types'
import type { HybridSearchOptions, RetrievalHit, Retriever } from '../../../shared/rag/retrieval'
import type { HitLookup } from '../../../shared/rag/search'
import { readCurrentPointer, type CurrentPointer, type IndexFs } from './atomicSwap'
import { CORPUS_TABLE } from './corpusIndexBuilder'
import type { LanceBinding, LanceRow, LanceTable } from './lanceBinding'
import { metadataFromRecord, type IndexRecord } from './lanceSchema'

/** Default number of hybrid hits returned when the caller gives no limit. */
export const DEFAULT_SEARCH_LIMIT = 10

export interface CorpusRetrieverOptions {
  indexRoot: string
  embedder: EmbeddingEngine
  binding: LanceBinding
  fs: IndexFs
}

export class CorpusRetriever implements Retriever, HitLookup {
  constructor(private readonly options: CorpusRetrieverOptions) {}

  async search(query: string, options: HybridSearchOptions = {}): Promise<RetrievalHit[]> {
    const { embedder } = this.options
    const { vectors } = await embedder.embed({ texts: [query] })
    const table = await this.openCurrentTable()

    const rows = await table.hybridSearch({
      vector: vectors[0],
      text: query,
      limit: options.limit ?? DEFAULT_SEARCH_LIMIT,
    })
    return rows.map(toRetrievalHit)
  }

  /** Resolve specific chunks by id — the parent sections of matched children —
   *  for TASK-013 parent-child expansion. Implements `HitLookup`. */
  async fetchByIds(ids: string[]): Promise<RetrievalHit[]> {
    if (ids.length === 0) return []
    const table = await this.openCurrentTable()
    const rows = await table.getByIds(ids)
    return rows.map(toRetrievalHit)
  }

  /** The corpus data as-of date for the UI scope banner: the live index
   *  pointer's build timestamp, NOT a per-hit effectiveDate. null when no index
   *  has been published yet. */
  async asOfDate(): Promise<string | null> {
    const { indexRoot, fs } = this.options
    const pointer = await readCurrentPointer(indexRoot, fs)
    return pointer?.builtAt ?? null
  }

  /** Open the live build's corpus table, or throw if nothing is published. */
  private async openCurrentTable(): Promise<LanceTable> {
    const { indexRoot, binding, fs } = this.options
    const pointer = await this.requireCurrentPointer(indexRoot, fs)
    const connection = await binding.connect(pointer.path)
    return connection.openTable(CORPUS_TABLE)
  }

  private async requireCurrentPointer(indexRoot: string, fs: IndexFs): Promise<CurrentPointer> {
    const pointer = await readCurrentPointer(indexRoot, fs)
    if (!pointer) {
      throw new Error(`No corpus index has been built yet under ${indexRoot} (missing current.json).`)
    }
    return pointer
  }
}

function toRetrievalHit(row: LanceRow): RetrievalHit {
  const record = row as unknown as IndexRecord
  return {
    id: record.id,
    score: row._relevance_score ?? 0,
    text: record.text,
    metadata: metadataFromRecord(record),
    parentId: record.parentId ?? null,
    level: record.level,
  }
}
