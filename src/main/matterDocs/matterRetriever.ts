// Hybrid retrieval over a single matter's indexed documents (TASK-021 dense
// leg, TASK-022 BM25 leg). DR-003 mandates hybrid BM25+vector search "전
// 코퍼스 적용" (across every corpus, matter documents included) because
// vector-only search misses exact section-number/quote/keyword matches — a
// concern that applies at least as strongly to a user's own uploaded material.
//
// The matter DB has no native hybrid-search engine (unlike the corpus's
// LanceDB, which fuses vector+BM25 internally), so this runs the vec0 KNN leg
// and an FTS5 `chunk_text MATCH` BM25 leg as two separate ranked queries and
// reciprocal-rank-fuses them manually — mirroring the corpus-agnostic
// combining retriever's own RRF-by-rank pattern (src/main/rag/search/
// combinedRetriever.ts), because the two legs' scores (L2 distance vs. BM25)
// live on incomparable scales and only rank position is comparable.

import type { Database as DatabaseType } from 'better-sqlite3'
import { assertSafeMatterId } from '../db/matterPaths'
import type { MatterConnectionSource, DocumentEmbedder } from './matterDocumentService'
import { reciprocalRankFuse } from '../rag/search/rrf'

export interface MatterSearchHit {
  documentId: string
  ordinal: number
  content: string
  /** Pseudo-distance derived from the fused RRF rank score — smaller is
   *  nearer/more relevant. Not a raw vec0 L2 distance once both legs
   *  contribute; see {@link toDistance}. */
  distance: number
}

export interface MatterRetrieverDeps {
  matterService: MatterConnectionSource
  embedder: DocumentEmbedder
  /** TASK-005/DR-009: sink for a bm25-leg failure, e.g. `(event) =>
   *  errorLogger.log(event, 'main')`. Optional so existing callers/tests keep
   *  working (mirrors `createLlmService`'s `onChildLog`) — without it, a bm25
   *  leg failure is degraded-past silently rather than reaching the local
   *  error log. Never a raw `console.error`: this is a matter-handling
   *  module, and record.ts's `toLogRecord` doc comment forbids interpolating
   *  the FTS5 driver's raw error message/stack here, since a MATCH syntax
   *  error can echo a fragment of the user's matter-scoped query text. */
  onError?: (event: unknown) => void
}

/** Default number of nearest chunks returned. */
const DEFAULT_K = 5

interface ChunkRow {
  chunkId: number
  documentId: string
  ordinal: number
  content: string
}

export class MatterRetriever {
  constructor(private readonly deps: MatterRetrieverDeps) {}

  /** Return the `k` most relevant indexed chunks in `matterId` for `query`,
   *  fusing a dense (vec0 KNN) leg with a lexical (FTS5 BM25) leg by rank. */
  async search(matterId: string, query: string, k: number = DEFAULT_K): Promise<MatterSearchHit[]> {
    assertSafeMatterId(matterId)
    const limit = normalizeK(k)
    const db: DatabaseType = this.deps.matterService.getConnection(matterId)

    const [vectorLeg, bm25Leg] = await Promise.all([
      this.vectorSearch(db, query, limit),
      Promise.resolve(this.bm25Search(db, query, limit)),
    ])

    return fuseByRank(vectorLeg, bm25Leg).slice(0, limit)
  }

  /** Dense leg: vec0 KNN over chunk_vectors, nearest first. */
  private async vectorSearch(db: DatabaseType, query: string, limit: number): Promise<ChunkRow[]> {
    const [vector] = await this.deps.embedder.embed([query])
    if (!vector) return []

    // vec0 requires the KNN `LIMIT` to sit directly on the virtual-table query and
    // rejects it when hidden behind a JOIN, so the KNN runs in an isolated CTE and
    // the join to `chunks` happens outside it. `limit` is a validated integer
    // literal (vec0 needs a literal/`k = ?`, and it flows from trusted code).
    return db
      .prepare(
        `WITH knn AS (
           SELECT rowid, distance FROM chunk_vectors
           WHERE embedding MATCH ? ORDER BY distance LIMIT ${limit}
         )
         SELECT c.chunk_id AS chunkId, c.document_id AS documentId, c.ordinal AS ordinal, c.content AS content
         FROM knn JOIN chunks c ON c.chunk_id = knn.rowid
         ORDER BY knn.distance`,
      )
      .all(JSON.stringify(vector)) as ChunkRow[]
  }

  /** Lexical leg: FTS5 `chunk_text MATCH` ranked by bm25(), best first. A
   *  query with no FTS5-legal tokens (or no matches) yields no rows — the
   *  vector leg alone still covers that case. */
  private bm25Search(db: DatabaseType, query: string, limit: number): ChunkRow[] {
    const match = ftsQuery(query)
    if (!match) return []
    try {
      // FTS5's bm25() auxiliary function must reference the virtual table by
      // its real name, not a join alias, or SQLite reports "no such column".
      return db
        .prepare(
          `SELECT c.chunk_id AS chunkId, c.document_id AS documentId, c.ordinal AS ordinal, c.content AS content
           FROM chunk_text JOIN chunks c ON c.chunk_id = chunk_text.rowid
           WHERE chunk_text.body MATCH ?
           ORDER BY bm25(chunk_text)
           LIMIT ${limit}`,
        )
        .all(match) as ChunkRow[]
    } catch (err) {
      // FTS5 MATCH syntax errors on some tokens (e.g. a lone punctuation-only
      // query) — degrade to vector-only rather than fail the whole search, but
      // log it: this catch is broad enough to also swallow a genuine defect
      // (corrupted FTS index, missing table, driver error), which must not
      // vanish silently. Routed through `onError` (DR-009's ErrorLogger), never
      // `console.error` — see the `MatterRetrieverDeps.onError` doc comment.
      // The event carries a fixed message plus the driver's bounded `code`
      // enum (e.g. 'SQLITE_ERROR') only — never `err.message`/`err.stack`
      // verbatim, since a MATCH syntax error can echo a fragment of the raw
      // query text and this is a matter-handling module.
      this.deps.onError?.({ level: 'error', message: `matterRetriever: bm25 leg failed (${errorCode(err)}); falling back to vector-only` })
      return []
    }
  }
}

/** The driver's bounded error-code enum (e.g. `SQLITE_ERROR`) if present,
 *  else `'unknown'` — safe to log verbatim, unlike `err.message`/`err.stack`,
 *  which can echo a fragment of the raw query text on a MATCH syntax error. */
function errorCode(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : 'unknown'
}

/**
 * Reciprocal-rank-fuse the dense and lexical leg into one ordered list,
 * deduplicated by chunk id (see the shared {@link reciprocalRankFuse}), then
 * map to the public {@link MatterSearchHit} shape with a pseudo-distance that
 * round-trips the fused score (so `matterSourceRetriever`'s
 * `score = 1/(1+distance)` recovers it exactly).
 */
function fuseByRank(vectorLeg: ChunkRow[], bm25Leg: ChunkRow[]): MatterSearchHit[] {
  return reciprocalRankFuse([vectorLeg, bm25Leg], (row) => String(row.chunkId))
    .map(({ item: row, score }) => ({
      documentId: row.documentId,
      ordinal: row.ordinal,
      content: row.content,
      distance: toDistance(score),
    }))
    .sort((a, b) => a.distance - b.distance)
}

/** Invert an RRF fused score into a "smaller is nearer" pseudo-distance:
 *  `distance = 1/fusedScore - 1`, the exact inverse of `score = 1/(1+distance)`. */
function toDistance(fusedScore: number): number {
  return 1 / fusedScore - 1
}

/** Build an FTS5 MATCH query from free text: quote each alphanumeric token so
 *  punctuation/operators in the user's query are never interpreted as FTS5
 *  query syntax, then OR them together (any-term recall — bm25() still ranks
 *  fuller matches highest). Returns null when the query has no such tokens. */
function ftsQuery(query: string): string | null {
  const tokens = query.match(/[\p{L}\p{N}]+/gu)
  if (!tokens || tokens.length === 0) return null
  return tokens.map((t) => `"${t.replace(/"/g, '""')}"`).join(' OR ')
}

/** Clamp `k` to a safe positive integer before it is inlined into SQL. */
function normalizeK(k: number): number {
  if (!Number.isInteger(k) || k < 1) {
    throw new Error(`search limit k must be a positive integer, got ${k}`)
  }
  return Math.min(k, 1000)
}
