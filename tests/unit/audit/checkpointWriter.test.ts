import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createPublicKey, verify } from 'node:crypto'
import type { Database as DatabaseType } from 'better-sqlite3'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { runMigrations } from '../../../src/main/db/migrate'
import { createSqliteAuditLogWriter } from '../../../src/main/audit/auditLogWriter'
import { createCheckpoint } from '../../../src/main/audit/checkpointWriter'
import { generateCheckpointKeyPair, exportPublicKeyPem, signEd25519, computePubkeyId, exportPublicKeyDer } from '../../../src/main/crypto/ed25519'
import { canonicalizeCheckpointFields } from '../../../src/main/audit/canonicalizeCheckpoint'
import type { CheckpointSigner } from '../../../src/main/crypto/checkpointKeyStore'

let baseDir: string
let db: DatabaseType
const rawKey = Buffer.alloc(32, 0x11)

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
  baseDir = mkdtempSync(join(tmpdir(), 'lc-ckwriter-'))
  db = openEncryptedDatabase({ path: join(baseDir, 'audit.db'), rawKey })
  runMigrations(db)
})

afterEach(() => {
  db.close()
  rmSync(baseDir, { recursive: true, force: true })
})

describe('createCheckpoint', () => {
  it('no-ops (returns null) when the audit log is empty', () => {
    const signer = makeSigner()

    const result = createCheckpoint({ getDb: () => db, signer })

    expect(result).toBeNull()
    expect(db.prepare('SELECT COUNT(*) AS n FROM audit_checkpoints').get()).toEqual({ n: 0 })
  })

  it('creates a checkpoint row with seq/head_hash/signature/pubkey_id/created_utc matching the chain head', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record({
      userId: 'u1',
      matterId: null,
      queryText: 'q',
      retrievedSources: [],
      responseText: 'r',
      coverageGap: false,
    })
    const signer = makeSigner()
    const now = () => new Date('2026-07-12T10:00:00.000Z')

    const result = createCheckpoint({ getDb: () => db, signer, now })

    expect(result).not.toBeNull()
    const head = db
      .prepare('SELECT entry_id, entry_hash FROM audit_log ORDER BY entry_id DESC LIMIT 1')
      .get() as { entry_id: number; entry_hash: string }

    const row = db.prepare('SELECT * FROM audit_checkpoints ORDER BY checkpoint_id DESC LIMIT 1').get() as {
      seq: number
      head_hash: string
      signature: string
      pubkey_id: string
      created_utc: string
    }
    expect(row.seq).toBe(head.entry_id)
    expect(row.head_hash).toBe(head.entry_hash)
    expect(row.pubkey_id).toBe(signer.pubkeyId)
    expect(row.created_utc).toBe('2026-07-12T10:00:00.000Z')

    const canonical = canonicalizeCheckpointFields({
      seq: row.seq,
      headHash: row.head_hash,
      pubkeyId: row.pubkey_id,
      createdUtc: row.created_utc,
    })
    // signature must verify against the canonicalized stored fields
    const publicKey = createPublicKey(signer.publicKeyPem)
    const verified = verify(null, Buffer.from(canonical), publicKey, Buffer.from(row.signature, 'base64'))
    expect(verified).toBe(true)
  })

  it('no-ops (returns null) when the latest checkpoint already covers the current head (idempotent)', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record({
      userId: 'u1',
      matterId: null,
      queryText: 'q',
      retrievedSources: [],
      responseText: 'r',
      coverageGap: false,
    })
    const signer = makeSigner()

    const first = createCheckpoint({ getDb: () => db, signer })
    const second = createCheckpoint({ getDb: () => db, signer })

    expect(first).not.toBeNull()
    expect(second).toBeNull()
    expect(db.prepare('SELECT COUNT(*) AS n FROM audit_checkpoints').get()).toEqual({ n: 1 })
  })

  it('creates a new checkpoint after new entries are appended since the last checkpoint', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record({
      userId: 'u1',
      matterId: null,
      queryText: 'q1',
      retrievedSources: [],
      responseText: 'r1',
      coverageGap: false,
    })
    const signer = makeSigner()
    createCheckpoint({ getDb: () => db, signer })

    writer.record({
      userId: 'u1',
      matterId: null,
      queryText: 'q2',
      retrievedSources: [],
      responseText: 'r2',
      coverageGap: false,
    })
    const second = createCheckpoint({ getDb: () => db, signer })

    expect(second).not.toBeNull()
    expect(db.prepare('SELECT COUNT(*) AS n FROM audit_checkpoints').get()).toEqual({ n: 2 })
  })

  it('makes audit_checkpoints append-only: UPDATE and DELETE are rejected', () => {
    const writer = createSqliteAuditLogWriter({ getDb: () => db })
    writer.record({
      userId: 'u1',
      matterId: null,
      queryText: 'q',
      retrievedSources: [],
      responseText: 'r',
      coverageGap: false,
    })
    createCheckpoint({ getDb: () => db, signer: makeSigner() })

    expect(() =>
      db.prepare('UPDATE audit_checkpoints SET seq = 999 WHERE checkpoint_id = 1').run(),
    ).toThrow(/append-only/i)
    expect(() => db.prepare('DELETE FROM audit_checkpoints WHERE checkpoint_id = 1').run()).toThrow(
      /append-only/i,
    )
  })
})
