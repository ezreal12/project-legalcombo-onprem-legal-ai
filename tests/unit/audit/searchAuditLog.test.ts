import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database as DatabaseType } from 'better-sqlite3'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { runMigrations } from '../../../src/main/db/migrate'
import { createSqliteAuditLogWriter } from '../../../src/main/audit/auditLogWriter'
import { searchAuditLog } from '../../../src/main/audit/searchAuditLog'

let baseDir: string
let db: DatabaseType
const rawKey = Buffer.alloc(32, 0x22)

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-audit-search-'))
  db = openEncryptedDatabase({ path: join(baseDir, 'audit.db'), rawKey })
  runMigrations(db)
})

afterEach(() => {
  db.close()
  rmSync(baseDir, { recursive: true, force: true })
})

function seed(): void {
  const writer = createSqliteAuditLogWriter({ getDb: () => db, now: () => new Date('2026-01-01T00:00:00.000Z') })
  writer.record({
    userId: 'local-user',
    matterId: 'matter-1',
    queryText: 'q1',
    retrievedSources: [],
    responseText: 'r1',
    coverageGap: false,
  })

  const writer2 = createSqliteAuditLogWriter({ getDb: () => db, now: () => new Date('2026-02-15T12:00:00.000Z') })
  writer2.record({
    userId: 'local-user',
    matterId: 'matter-2',
    queryText: 'q2',
    retrievedSources: [{ documentId: 'd1', documentTitle: 't1', anchorLabel: 'a1' }],
    responseText: 'r2',
    coverageGap: true,
  })

  const writer3 = createSqliteAuditLogWriter({ getDb: () => db, now: () => new Date('2026-03-30T23:59:00.000Z') })
  writer3.record({
    userId: 'local-user',
    matterId: null,
    queryText: 'q3',
    retrievedSources: [],
    responseText: 'r3',
    coverageGap: false,
  })
}

describe('searchAuditLog', () => {
  it('returns all entries, most recent first, when no filter is given', () => {
    seed()

    const results = searchAuditLog(db, {})

    expect(results.entries.map((r) => r.queryText)).toEqual(['q3', 'q2', 'q1'])
  })

  it('filters by matterId, returning only entries for that matter', () => {
    seed()

    const results = searchAuditLog(db, { matterId: 'matter-2' })

    expect(results.entries).toHaveLength(1)
    expect(results.entries[0]?.queryText).toBe('q2')
    expect(results.entries[0]?.retrievedSources).toEqual([
      { documentId: 'd1', documentTitle: 't1', anchorLabel: 'a1' },
    ])
  })

  it('filters by matterId of a matter that no longer exists (deleted matter history remains searchable)', () => {
    seed()

    const results = searchAuditLog(db, { matterId: 'matter-1' })

    expect(results.entries).toHaveLength(1)
    expect(results.entries[0]?.queryText).toBe('q1')
  })

  it('filters by null matterId, returning only unscoped entries', () => {
    seed()

    const results = searchAuditLog(db, { matterId: null })

    expect(results.entries).toHaveLength(1)
    expect(results.entries[0]?.queryText).toBe('q3')
  })

  it('filters by inclusive date range', () => {
    seed()

    const results = searchAuditLog(db, {
      dateFrom: '2026-01-15T00:00:00.000Z',
      dateTo: '2026-02-28T23:59:59.999Z',
    })

    expect(results.entries.map((r) => r.queryText)).toEqual(['q2'])
  })

  it('filters coverageGapOnly=true, returning only rows with coverage_gap=true', () => {
    seed()

    const results = searchAuditLog(db, { coverageGapOnly: true })

    expect(results.entries.map((r) => r.queryText)).toEqual(['q2'])
  })

  it('combines matter and coverage-gap filters', () => {
    seed()

    const results = searchAuditLog(db, { matterId: 'matter-2', coverageGapOnly: true })

    expect(results.entries.map((r) => r.queryText)).toEqual(['q2'])

    const noneMatch = searchAuditLog(db, { matterId: 'matter-1', coverageGapOnly: true })
    expect(noneMatch.entries).toEqual([])
  })

  it('returns an empty array when nothing matches', () => {
    seed()

    const results = searchAuditLog(db, { matterId: 'no-such-matter' })

    expect(results.entries).toEqual([])
  })

  it('returns an empty array when the log is empty', () => {
    expect(searchAuditLog(db, {}).entries).toEqual([])
  })

  it('includes the hash-chain fields needed for later verification', () => {
    seed()

    const [latest] = searchAuditLog(db, { matterId: null }).entries

    expect(latest?.prevHash).toEqual(expect.any(String))
    expect(latest?.entryHash).toEqual(expect.any(String))
    expect(latest?.entryId).toEqual(expect.any(Number))
  })

  it('reports truncated=false when the result count is within the limit', () => {
    seed()

    const results = searchAuditLog(db, {}, { limit: 100 })

    expect(results.truncated).toBe(false)
    expect(results.entries).toHaveLength(3)
  })

  it('caps results at the configured limit and reports truncated=true when more rows match', () => {
    const writer = createSqliteAuditLogWriter({
      getDb: () => db,
      now: () => new Date('2026-01-01T00:00:00.000Z'),
    })
    for (let i = 0; i < 5; i++) {
      writer.record({
        userId: 'local-user',
        matterId: null,
        queryText: `q${i}`,
        retrievedSources: [],
        responseText: `r${i}`,
        coverageGap: false,
      })
    }

    const results = searchAuditLog(db, {}, { limit: 3 })

    expect(results.truncated).toBe(true)
    // Newest-first ordering is preserved under the cap — the most recent 3
    // of the 5 rows written, not an arbitrary 3.
    expect(results.entries.map((r) => r.queryText)).toEqual(['q4', 'q3', 'q2'])
  })
})
