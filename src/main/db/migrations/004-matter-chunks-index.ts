import type { Database as DatabaseType } from 'better-sqlite3'
import type { Migration } from '../migrate'

/**
 * Index `chunks(document_id, ordinal)` (TASK-022 perf).
 *
 * The citation-verification registry (`matterCitationRegistry.ts`) resolves
 * each cited anchor with `WHERE (document_id = ? AND ordinal = ?) OR ...`.
 * Without a supporting index that predicate cannot be seeked and SQLite full-
 * scans `chunks` — a table that can hold thousands of rows per matter — on
 * every citation-verification pass over an LLM answer. This index lets
 * SQLite's OR-optimization (or an equivalent `IN (VALUES ...)` rewrite) seek
 * per anchor instead.
 */
const migration: Migration = {
  version: 3,
  name: 'matter-chunks-index',
  up(db: DatabaseType): void {
    db.exec(`
      CREATE INDEX idx_chunks_document_ordinal ON chunks(document_id, ordinal);
    `)
  },
}

export default migration
