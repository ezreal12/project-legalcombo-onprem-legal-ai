import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database as DatabaseType } from 'better-sqlite3'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { runMigrations } from '../../../src/main/db/migrate'
import { createSqliteAuditLogWriter } from '../../../src/main/audit/auditLogWriter'
import { verifyAuditChain } from '../../../src/main/audit/verifyAuditChain'
import type { AuditLogEntryInput } from '../../../src/shared/audit/auditLog'

let baseDir: string
let db: DatabaseType

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-verifychain-'))
  db = openEncryptedDatabase({ path: join(baseDir, 'audit.db'), rawKey: Buffer.alloc(32, 0xab) })
  runMigrations(db)
})

afterEach(() => {
  db.close()
  rmSync(baseDir, { recursive: true, force: true })
})

function entry(queryText: string): AuditLogEntryInput {
  return {
    userId: 'local-user',
    matterId: null,
    queryText,
    retrievedSources: [],
    responseText: `response to ${queryText}`,
    coverageGap: false,
  }
}

describe('verifyAuditChain', () => {
  it('reports a clean chain as valid', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record(entry('q1'))
    writer.record(entry('q2'))
    writer.record(entry('q3'))

    expect(verifyAuditChain(db)).toEqual({ valid: true, firstInvalidEntryId: null })
  })

  it('reports a valid, empty chain', () => {
    expect(verifyAuditChain(db)).toEqual({ valid: true, firstInvalidEntryId: null })
  })

  it('detects tampering with a middle entry (attacker bypasses the trigger layer directly)', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record(entry('q1'))
    writer.record(entry('q2'))
    writer.record(entry('q3'))

    // Simulate an attacker with lower-level DB access: this app's own
    // connection cannot UPDATE (the triggers block it), so drop the trigger
    // first to exercise the second line of defense — the hash chain itself.
    db.exec('DROP TRIGGER audit_log_no_update')
    db.prepare("UPDATE audit_log SET response_text = 'tampered' WHERE entry_id = 2").run()

    expect(verifyAuditChain(db)).toEqual({ valid: false, firstInvalidEntryId: 2 })
  })
})
