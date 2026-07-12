import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database as DatabaseType } from 'better-sqlite3'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { runMigrations } from '../../../src/main/db/migrate'

let baseDir: string
let db: DatabaseType
const rawKey = Buffer.alloc(32, 0xcd)

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-mig-'))
  db = openEncryptedDatabase({ path: join(baseDir, 'audit.db'), rawKey })
})

afterEach(() => {
  db.close()
  rmSync(baseDir, { recursive: true, force: true })
})

function columns(table: string): string[] {
  return (db.pragma(`table_info(${table})`) as Array<{ name: string }>).map((c) => c.name)
}

describe('runMigrations', () => {
  it('creates the audit_log store with the expected columns', () => {
    runMigrations(db)

    const cols = columns('audit_log')
    for (const expected of [
      'entry_id',
      'user_id',
      'matter_id',
      'timestamp',
      'query_text',
      'retrieved_sources',
      'response_text',
      'coverage_gap',
      'prev_hash',
      'entry_hash',
    ]) {
      expect(cols).toContain(expected)
    }
  })

  it('makes audit_log append-only: UPDATE and DELETE are rejected', () => {
    runMigrations(db)
    db.prepare(
      `INSERT INTO audit_log (user_id, timestamp, query_text, retrieved_sources, response_text, prev_hash, entry_hash)
       VALUES ('u1', '2026-07-07T00:00:00Z', 'q', '[]', 'r', 'p', 'h')`,
    ).run()

    expect(() => db.prepare('UPDATE audit_log SET query_text = ? WHERE entry_id = 1').run('x')).toThrow(
      /append-only/i,
    )
    expect(() => db.prepare('DELETE FROM audit_log WHERE entry_id = 1').run()).toThrow(/append-only/i)
  })

  it('applies a caller-supplied migration set instead of the default audit set', () => {
    runMigrations(db, [
      {
        version: 1,
        name: 'custom',
        up: (d) => d.exec('CREATE TABLE custom_thing (id INTEGER PRIMARY KEY)'),
      },
    ])

    // The custom table exists; the default audit_log was NOT applied to this DB.
    expect(columns('custom_thing')).toContain('id')
    expect(columns('audit_log')).toEqual([])
  })

  it('creates an index on audit_log(matter_id, timestamp) to support filtered search', () => {
    runMigrations(db)

    const indexes = (db.pragma('index_list(audit_log)') as Array<{ name: string }>).map(
      (i) => i.name,
    )
    expect(indexes).toContain('idx_audit_log_matter_timestamp')
  })

  it('creates indexes that support matter-less searches (date-only and coverage-gap-only)', () => {
    runMigrations(db)

    const indexes = (db.pragma('index_list(audit_log)') as Array<{ name: string }>).map(
      (i) => i.name,
    )
    // matter_id is optional in the search UI, so a date-range-only or
    // coverage-gap-only search never constrains matter_id by equality and
    // can't use idx_audit_log_matter_timestamp — these cover that shape.
    expect(indexes).toContain('idx_audit_log_timestamp')
    expect(indexes).toContain('idx_audit_log_coverage_gap')
  })

  it('records the applied version and is idempotent on a second run', () => {
    runMigrations(db)
    const applied = db
      .prepare('SELECT version FROM schema_migrations ORDER BY version')
      .all() as Array<{ version: number }>
    expect(applied.map((r) => r.version)).toContain(1)

    // second run applies nothing new and does not throw
    expect(() => runMigrations(db)).not.toThrow()
    const after = db.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get() as { n: number }
    expect(after.n).toBe(applied.length)
  })
})
