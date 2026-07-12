import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database as DatabaseType } from 'better-sqlite3'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { runMigrations } from '../../../src/main/db/migrate'
import { createSqliteAuditLogWriter } from '../../../src/main/audit/auditLogWriter'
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
const rawKey = Buffer.alloc(32, 0x22)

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
  baseDir = mkdtempSync(join(tmpdir(), 'lc-ckverify-'))
  db = openEncryptedDatabase({ path: join(baseDir, 'audit.db'), rawKey })
  runMigrations(db)
})

afterEach(() => {
  db.close()
  rmSync(baseDir, { recursive: true, force: true })
})

function recordEntry(writer: ReturnType<typeof createSqliteAuditLogWriter>, n: number): void {
  writer.record({
    userId: 'u1',
    matterId: null,
    queryText: `q${n}`,
    retrievedSources: [],
    responseText: `r${n}`,
    coverageGap: false,
  })
}

describe('verifyLatestCheckpoint', () => {
  it('reports invalid when there is no checkpoint yet', () => {
    const signer = makeSigner()

    const result = verifyLatestCheckpoint(db, signer.publicKeyPem)

    expect(result).toEqual({ valid: false, reason: 'no-checkpoint' })
  })

  it('reports valid for a freshly created checkpoint matching the live chain', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    recordEntry(writer, 1)
    const signer = makeSigner()
    createCheckpoint({ getDb: () => db, signer })

    const result = verifyLatestCheckpoint(db, signer.publicKeyPem)

    expect(result).toEqual({ valid: true, reason: null })
  })

  it('reports invalid when the signature bytes have been tampered with', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    recordEntry(writer, 1)
    const signer = makeSigner()
    createCheckpoint({ getDb: () => db, signer })

    db.exec('DROP TRIGGER audit_checkpoints_no_update')
    db.prepare("UPDATE audit_checkpoints SET signature = 'AAAA' WHERE checkpoint_id = 1").run()

    const result = verifyLatestCheckpoint(db, signer.publicKeyPem)

    expect(result).toEqual({ valid: false, reason: 'signature-invalid' })
  })

  it('reports invalid when verified against the wrong public key', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    recordEntry(writer, 1)
    const signer = makeSigner()
    createCheckpoint({ getDb: () => db, signer })

    const wrongSigner = makeSigner()

    const result = verifyLatestCheckpoint(db, wrongSigner.publicKeyPem)

    expect(result).toEqual({ valid: false, reason: 'signature-invalid' })
  })

  it('reports invalid ("tail-deleted") when entries after the checkpointed seq are removed', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    recordEntry(writer, 1)
    recordEntry(writer, 2)
    const signer = makeSigner()
    createCheckpoint({ getDb: () => db, signer })

    // Simulate an attacker with lower-level DB access dropping the append-only
    // trigger and deleting the latest row(s) — this is the flagship AC scenario.
    db.exec('DROP TRIGGER audit_log_no_delete')
    db.prepare('DELETE FROM audit_log WHERE entry_id = 2').run()

    const result = verifyLatestCheckpoint(db, signer.publicKeyPem)

    expect(result).toEqual({ valid: false, reason: 'tail-deleted' })
  })

  it('reports invalid ("tail-deleted") when the entry_hash stored at the checkpointed seq no longer matches head_hash', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    recordEntry(writer, 1)
    const signer = makeSigner()
    createCheckpoint({ getDb: () => db, signer })

    // Simulate lower-level tampering of the stored hash column directly (a
    // different attack surface from deleting the row outright, but the same
    // "live chain no longer matches what was attested" signal).
    db.exec('DROP TRIGGER audit_log_no_update')
    db.prepare("UPDATE audit_log SET entry_hash = 'deadbeef' WHERE entry_id = 1").run()

    const result = verifyLatestCheckpoint(db, signer.publicKeyPem)

    expect(result).toEqual({ valid: false, reason: 'tail-deleted' })
  })
})
