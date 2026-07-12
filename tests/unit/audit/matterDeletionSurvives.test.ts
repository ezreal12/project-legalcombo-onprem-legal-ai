import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database as DatabaseType } from 'better-sqlite3'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { runMigrations } from '../../../src/main/db/migrate'
import { createSqliteAuditLogWriter } from '../../../src/main/audit/auditLogWriter'
import { MatterService } from '../../../src/main/db/matterService'

let userDataDir: string
let auditDb: DatabaseType
let matterService: MatterService
const dek = Buffer.alloc(32, 0xab)

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-audit-matter-'))
  auditDb = openEncryptedDatabase({ path: join(userDataDir, 'audit.db'), rawKey: dek })
  runMigrations(auditDb)
  matterService = new MatterService({ userDataDir, dek })
})

afterEach(() => {
  matterService.dispose()
  auditDb.close()
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('audit-log referential integrity across matter deletion (M5 / D6)', () => {
  it('an audit entry referencing a matterId survives deletion of that matter', () => {
    const matter = matterService.createMatter('Acme v. Globex')
    const writer = createSqliteAuditLogWriter({ getDb: () => auditDb })
    writer.record({
      userId: 'local-user',
      matterId: matter.matterId,
      queryText: 'is a voluntary act required?',
      retrievedSources: [],
      responseText: 'A voluntary act is required.',
      coverageGap: false,
    })

    matterService.deleteMatter(matter.matterId)

    const row = auditDb
      .prepare('SELECT matter_id, response_text FROM audit_log WHERE matter_id = ?')
      .get(matter.matterId) as { matter_id: string; response_text: string } | undefined

    expect(row).toBeDefined()
    expect(row?.response_text).toBe('A voluntary act is required.')
  })
})
