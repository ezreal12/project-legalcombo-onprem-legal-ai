// Minimal dense retrieval over a single matter's indexed documents (TASK-021).
//
// This proves AC#3 — an uploaded document is searchable in THAT matter's index —
// and nothing more. It embeds the query, runs a vec0 KNN over the matter's
// chunk_vectors, and joins back to `chunks` for the text. The full search
// orchestrator (hybrid FTS + rerank + parent expansion, shared with the corpus
// retriever) is TASK-022; keeping this thin avoids pre-building that here.

import type { Database as DatabaseType } from 'better-sqlite3'
import { assertSafeMatterId } from '../db/matterPaths'
import type { MatterConnectionSource, DocumentEmbedder } from './matterDocumentService'

export interface MatterSearchHit {
  documentId: string
  ordinal: number
  content: string
  /** vec0 L2 distance — smaller is nearer. */
  distance: number
}

export interface MatterRetrieverDeps {
  matterService: MatterConnectionSource
  embedder: DocumentEmbedder
}

/** Default number of nearest chunks returned. */
const DEFAULT_K = 5

export class MatterRetriever {
  constructor(private readonly deps: MatterRetrieverDeps) {}

  /** Return the `k` nearest indexed chunks in `matterId` to `query`, nearest first. */
  async search(matterId: string, query: string, k: number = DEFAULT_K): Promise<MatterSearchHit[]> {
    assertSafeMatterId(matterId)
    const limit = normalizeK(k)
    const [vector] = await this.deps.embedder.embed([query])
    if (!vector) return []

    const db: DatabaseType = this.deps.matterService.getConnection(matterId)
    // vec0 requires the KNN `LIMIT` to sit directly on the virtual-table query and
    // rejects it when hidden behind a JOIN, so the KNN runs in an isolated CTE and
    // the join to `chunks` happens outside it. `limit` is a validated integer
    // literal (vec0 needs a literal/`k = ?`, and it flows from trusted code).
    const rows = db
      .prepare(
        `WITH knn AS (
           SELECT rowid, distance FROM chunk_vectors
           WHERE embedding MATCH ? ORDER BY distance LIMIT ${limit}
         )
         SELECT c.document_id AS documentId, c.ordinal AS ordinal, c.content AS content, knn.distance AS distance
         FROM knn JOIN chunks c ON c.chunk_id = knn.rowid
         ORDER BY knn.distance`,
      )
      .all(JSON.stringify(vector)) as MatterSearchHit[]
    return rows
  }
}

/** Clamp `k` to a safe positive integer before it is inlined into SQL. */
function normalizeK(k: number): number {
  if (!Number.isInteger(k) || k < 1) {
    throw new Error(`search limit k must be a positive integer, got ${k}`)
  }
  return Math.min(k, 1000)
}
