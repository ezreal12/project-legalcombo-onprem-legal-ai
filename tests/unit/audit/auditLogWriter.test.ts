import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database as DatabaseType } from 'better-sqlite3'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { runMigrations } from '../../../src/main/db/migrate'
import { createSqliteAuditLogWriter } from '../../../src/main/audit/auditLogWriter'
import { canonicalizeAuditFields } from '../../../src/main/audit/canonicalize'
import { AUDIT_GENESIS_HASH, computeEntryHash } from '../../../src/main/audit/hashChain'
import type { AuditLogEntryInput } from '../../../src/shared/audit/auditLog'

let baseDir: string
let db: DatabaseType

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-auditwriter-'))
  db = openEncryptedDatabase({ path: join(baseDir, 'audit.db'), rawKey: Buffer.alloc(32, 0xab) })
  runMigrations(db)
})

afterEach(() => {
  db.close()
  rmSync(baseDir, { recursive: true, force: true })
})

function entry(over: Partial<AuditLogEntryInput> = {}): AuditLogEntryInput {
  return {
    userId: 'local-user',
    matterId: null,
    queryText: 'is a voluntary act required?',
    retrievedSources: [
      { documentId: 'penal-6.01', documentTitle: 'Requirement of Voluntary Act', anchorLabel: 'Tex. Penal Code Sec. 6.01' },
    ],
    responseText: 'A voluntary act is required.',
    coverageGap: false,
    ...over,
  }
}

interface AuditRow {
  entry_id: number
  user_id: string
  matter_id: string | null
  timestamp: string
  query_text: string
  retrieved_sources: string
  response_text: string
  coverage_gap: string | null
  prev_hash: string
  entry_hash: string
}

function rows(): AuditRow[] {
  return db.prepare('SELECT * FROM audit_log ORDER BY entry_id').all() as AuditRow[]
}

describe('createSqliteAuditLogWriter', () => {
  it("the first entry's prev_hash is the genesis constant", () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record(entry())

    const [first] = rows()
    expect(first.prev_hash).toBe(AUDIT_GENESIS_HASH)
  })

  it("the second entry's prev_hash equals the first entry's entry_hash (chain linkage)", () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record(entry({ queryText: 'first query' }))
    writer.record(entry({ queryText: 'second query' }))

    const [first, second] = rows()
    expect(second.prev_hash).toBe(first.entry_hash)
  })

  it('stored entry_hash matches independent recomputation via canonicalize + computeEntryHash', () => {
    const fixedNow = new Date('2026-07-07T12:00:00.000Z')
    const writer = createSqliteAuditLogWriter({ getDb: () => db, now: () => fixedNow })
    writer.record(entry())

    const [row] = rows()
    const recomputedCanonical = canonicalizeAuditFields({
      userId: row.user_id,
      matterId: row.matter_id,
      timestamp: row.timestamp,
      queryText: row.query_text,
      retrievedSources: JSON.parse(row.retrieved_sources),
      responseText: row.response_text,
      coverageGap: row.coverage_gap === 'true',
    })
    const recomputedHash = computeEntryHash(recomputedCanonical, row.prev_hash)

    expect(row.entry_hash).toBe(recomputedHash)
    expect(row.timestamp).toBe(fixedNow.toISOString())
  })

  it('rejects UPDATE/DELETE on the inserted row (ties append-only AC to this module)', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record(entry())

    const [row] = rows()
    expect(() =>
      db.prepare('UPDATE audit_log SET response_text = ? WHERE entry_id = ?').run('tampered', row.entry_id),
    ).toThrow(/append-only/i)
    expect(() => db.prepare('DELETE FROM audit_log WHERE entry_id = ?').run(row.entry_id)).toThrow(
      /append-only/i,
    )
  })

  it('round-trips a null matterId', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record(entry({ matterId: null }))

    const [row] = rows()
    expect(row.matter_id).toBeNull()
  })

  it('round-trips a real matterId', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record(entry({ matterId: 'matter-123' }))

    const [row] = rows()
    expect(row.matter_id).toBe('matter-123')
  })
})
