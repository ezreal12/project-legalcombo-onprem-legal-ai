import type { Database as DatabaseType } from 'better-sqlite3'
import type { AuditLogEntryInput, AuditLogWriter } from '../../shared/audit/auditLog'
import { canonicalizeAuditFields } from './canonicalize'
import { AUDIT_GENESIS_HASH, computeEntryHash } from './hashChain'

export interface CreateSqliteAuditLogWriterOptions {
  /**
   * Lazy thunk returning the audit database connection. Lazy because the
   * research-IPC pipeline is constructed and registered BEFORE the encryption
   * core resolves (see `src/main/index.ts`) — the writer cannot capture a
   * live `Database` at construction time, only at call time.
   */
  getDb: () => DatabaseType
  /** Clock seam for deterministic tests. Defaults to `() => new Date()`. */
  now?: () => Date
}

/**
 * Append-only, hash-chained writer for the `audit_log` store (DR-005). Reads
 * the last entry's `entry_hash` (or the genesis constant if the table is
 * empty) and the insert inside one `db.transaction(...)` so the
 * read-last-hash-then-insert is atomic, matching `migrate.ts`'s transaction
 * style.
 */
export function createSqliteAuditLogWriter(
  options: CreateSqliteAuditLogWriterOptions,
): AuditLogWriter {
  const now = options.now ?? (() => new Date())

  return {
    record(input: AuditLogEntryInput): void {
      const db = options.getDb()
      const lastHashStmt = db
        .prepare('SELECT entry_hash FROM audit_log ORDER BY entry_id DESC LIMIT 1')
        .pluck()

      const insert = db.prepare(
        `INSERT INTO audit_log
           (user_id, matter_id, timestamp, query_text, retrieved_sources, response_text, coverage_gap, prev_hash, entry_hash)
         VALUES (@userId, @matterId, @timestamp, @queryText, @retrievedSources, @responseText, @coverageGap, @prevHash, @entryHash)`,
      )

      db.transaction(() => {
        const prevHash = (lastHashStmt.get() as string | undefined) ?? AUDIT_GENESIS_HASH
        const timestamp = now().toISOString()
        const canonical = canonicalizeAuditFields({
          userId: input.userId,
          matterId: input.matterId,
          timestamp,
          queryText: input.queryText,
          retrievedSources: input.retrievedSources,
          responseText: input.responseText,
          coverageGap: input.coverageGap,
        })
        const entryHash = computeEntryHash(canonical, prevHash)

        insert.run({
          userId: input.userId,
          matterId: input.matterId,
          timestamp,
          queryText: input.queryText,
          retrievedSources: JSON.stringify(input.retrievedSources),
          responseText: input.responseText,
          coverageGap: String(input.coverageGap),
          prevHash,
          entryHash,
        })
      })()
    },
  }
}
