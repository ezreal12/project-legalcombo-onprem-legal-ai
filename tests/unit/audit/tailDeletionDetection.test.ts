import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database as DatabaseType } from 'better-sqlite3'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { runMigrations } from '../../../src/main/db/migrate'
import { createSqliteAuditLogWriter } from '../../../src/main/audit/auditLogWriter'
import { verifyAuditChain } from '../../../src/main/audit/verifyAuditChain'
import { createCheckpoint } from '../../../src/main/audit/checkpointWriter'
import { verifyLatestCheckpoint } from '../../../src/main/audit/verifyCheckpoint'
import {
  generateCheckpointKeyPair,
  exportPublicKeyPem,
  exportPublicKeyDer,
  signEd25519,
  computePubkeyId,
} from '../../../src/main/crypto/ed25519'
import type { CheckpointSigner } from '../../../src/main/crypto/checkpointKeyStore'

let baseDir: string
let db: DatabaseType
const rawKey = Buffer.alloc(32, 0x33)

function makeSigner(): CheckpointSigner {
  const { privateKey, publicKey } = generateCheckpointKeyPair()
  const pubkeyId = computePubkeyId(exportPublicKeyDer(publicKey))
  return {
    pubkeyId,
    publicKeyPem: exportPublicKeyPem(publicKey),
    sign: (canonical: string) => signEd25519(privateKey, Buffer.from(canonical)).toString('base64'),
  }
}

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-taildel-'))
  db = openEncryptedDatabase({ path: join(baseDir, 'audit.db'), rawKey })
  runMigrations(db)
})

afterEach(() => {
  db.close()
  rmSync(baseDir, { recursive: true, force: true })
})

describe('checkpoint tail-deletion detection (M4 / TASK-018 acceptance criterion)', () => {
  it('verifyAuditChain alone misses a tail deletion, but verifyLatestCheckpoint catches it', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    for (let i = 1; i <= 5; i++) {
      writer.record({
        userId: 'local-user',
        matterId: null,
        queryText: `question ${i}`,
        retrievedSources: [],
        responseText: `answer ${i}`,
        coverageGap: false,
      })
    }

    const signer = makeSigner()
    const checkpoint = createCheckpoint({ getDb: () => db, signer })
    expect(checkpoint?.seq).toBe(5)

    // Attacker with lower-level DB access: bypass the append-only trigger and
    // delete the most recent 2 rows (the latest entries, after the checkpoint).
    db.exec('DROP TRIGGER audit_log_no_delete')
    db.prepare('DELETE FROM audit_log WHERE entry_id IN (4, 5)').run()

    // Gap proven: the remaining 3-row chain is still internally consistent —
    // each entry's prev_hash/entry_hash linkage is unbroken — so a pure
    // forward hash-chain walk reports valid, even though 2 real entries and
    // their signed checkpoint reference are now gone.
    expect(verifyAuditChain(db)).toEqual({ valid: true, firstInvalidEntryId: null })

    // Fix proven: the checkpoint signed seq=5/head_hash=<hash of entry 5>,
    // but entry_id=5 no longer exists in the live table — verifyLatestCheckpoint
    // catches exactly this.
    expect(verifyLatestCheckpoint(db, signer.publicKeyPem)).toEqual({
      valid: false,
      reason: 'tail-deleted',
    })
  })
})
