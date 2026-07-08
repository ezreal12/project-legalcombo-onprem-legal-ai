// Live query-time retrieval: resolve the current index via current.json, embed
// the query, run LanceDB hybrid (vector + BM25, RRF-fused) search, and
// normalize rows to the shared RetrievalHit contract for M3. Depends only on
// the injected EmbeddingEngine + LanceBinding seams, so it is testable offline
// (the unit test uses a deterministic embedder over a tiny real dataset).

import type { EmbeddingEngine } from '../../../shared/llm/types'
import type { HybridSearchOptions, RetrievalHit, Retriever } from '../../../shared/rag/retrieval'
import { readCurrentPointer, type IndexFs } from './atomicSwap'
import { CORPUS_TABLE } from './corpusIndexBuilder'
import type { LanceBinding, LanceRow } from './lanceBinding'
import { metadataFromRecord, type IndexRecord } from './lanceSchema'

/** Default number of hybrid hits returned when the caller gives no limit. */
export const DEFAULT_SEARCH_LIMIT = 10

export interface CorpusRetrieverOptions {
  indexRoot: string
  embedder: EmbeddingEngine
  binding: LanceBinding
  fs: IndexFs
}

export class CorpusRetriever implements Retriever {
  constructor(private readonly options: CorpusRetrieverOptions) {}

  async search(query: string, options: HybridSearchOptions = {}): Promise<RetrievalHit[]> {
    const { indexRoot, embedder, binding, fs } = this.options
    const pointer = await readCurrentPointer(indexRoot, fs)
    if (!pointer) {
      throw new Error(`No corpus index has been built yet under ${indexRoot} (missing current.json).`)
    }

    const { vectors } = await embedder.embed({ texts: [query] })
    const connection = await binding.connect(pointer.path)
    const table = await connection.openTable(CORPUS_TABLE)

    const rows = await table.hybridSearch({
      vector: vectors[0],
      text: query,
      limit: options.limit ?? DEFAULT_SEARCH_LIMIT,
    })
    return rows.map(toRetrievalHit)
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
