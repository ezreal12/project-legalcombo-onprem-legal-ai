import type { Database as DatabaseType } from 'better-sqlite3'
import type { Migration } from '../migrate'

/**
 * Per-matter uploaded-document metadata table (TASK-021 / PRD-MTR-REQ-001).
 *
 * Complements the `chunks` / `chunk_vectors` / `chunk_text` tables (migration
 * 002) with one row per uploaded PDF/DOCX: enough to list a matter's documents,
 * locate its encrypted original blob on disk, and de-duplicate re-uploads by
 * content hash. The original bytes themselves are NOT stored in the DB — they
 * live in a separate libsodium-encrypted blob file referenced by `blob_path`.
 * Lives on the same per-matter, individually-encrypted sqlite-vec file, so this
 * metadata inherits the matter's cryptographic isolation.
 */
const migration: Migration = {
  version: 2,
  name: 'matter-documents',
  up(db: DatabaseType): void {
    db.exec(`
      CREATE TABLE documents (
        document_id   TEXT PRIMARY KEY,
        matter_id     TEXT NOT NULL,
        original_name TEXT NOT NULL,
        mime          TEXT NOT NULL,
        sha256        TEXT NOT NULL,
        blob_path     TEXT NOT NULL,
        created_at    TEXT NOT NULL,
        chunk_count   INTEGER NOT NULL
      );

      CREATE INDEX idx_documents_sha256 ON documents(sha256);
    `)
  },
}

export default migration
