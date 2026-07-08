import type { Database as DatabaseType } from 'better-sqlite3'
import type { Migration } from '../migrate'
import { EMBEDDING_MODEL } from '../../../shared/llm/modelCatalog'

/**
 * Per-matter sqlite-vec store (TASK-020 / PRD-MTR-REQ-003).
 *
 * Creates the physical schema every matter file needs: a `vec0` virtual table
 * for dense KNN over Qwen3-Embedding-0.6B vectors, paired with an `fts5` table
 * for lexical/hybrid retrieval, plus a plain `chunks` metadata table keyed by
 * the same rowid so a vector/text hit can be joined back to its source chunk.
 *
 * The store only — document ingestion into these tables ships in TASK-021.
 * Requires the connection to have been opened with `loadVectorExtension: true`
 * (the vec0 extension must already be loaded on the keyed connection).
 */
const migration: Migration = {
  version: 1,
  name: 'matter-vec',
  up(db: DatabaseType): void {
    db.exec(`
      CREATE VIRTUAL TABLE chunk_vectors USING vec0(
        embedding float[${EMBEDDING_MODEL.dimensions}]
      );

      CREATE VIRTUAL TABLE chunk_text USING fts5(body);

      CREATE TABLE chunks (
        chunk_id    INTEGER PRIMARY KEY,
        document_id TEXT NOT NULL,
        ordinal     INTEGER NOT NULL,
        content     TEXT NOT NULL,
        created_at  TEXT NOT NULL
      );
    `)
  },
}

export default migration
