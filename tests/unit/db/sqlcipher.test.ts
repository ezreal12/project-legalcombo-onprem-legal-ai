import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import PlainDatabase from 'better-sqlite3-multiple-ciphers'
import {
  openEncryptedDatabase,
  getAuditDb,
  closeAll,
} from '../../../src/main/db/sqlcipher'

let baseDir: string
let dbPath: string
const rawKey = Buffer.alloc(32, 0xab) // deterministic 32-byte raw key

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-db-'))
  dbPath = join(baseDir, 'audit.db')
})

afterEach(() => {
  closeAll()
  rmSync(baseDir, { recursive: true, force: true })
})

describe('openEncryptedDatabase', () => {
  it('rejects a raw key that is not 32 bytes (defensive guard against a truncated/corrupted DEK)', () => {
    expect(() =>
      openEncryptedDatabase({ path: dbPath, rawKey: Buffer.alloc(16, 0xab) }),
    ).toThrow(/32 bytes/i)
  })

  it('round-trips a record through an encrypted store (acceptance #3)', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey })
    db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT)')
    db.prepare('INSERT INTO t (v) VALUES (?)').run('hello world')

    const row = db.prepare('SELECT v FROM t WHERE id = 1').get() as { v: string }

    expect(row.v).toBe('hello world')
    db.close()
  })

  it('uses WAL journal mode and a real SQLCipher cipher', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey })

    expect(String(db.pragma('journal_mode', { simple: true })).toLowerCase()).toBe('wal')
    expect(String(db.pragma('cipher_version', { simple: true })).length).toBeGreaterThan(0)
    db.close()
  })

  it('cannot be read without the key — the file is encrypted at rest (acceptance #4)', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey })
    db.exec('CREATE TABLE secret (v TEXT)')
    db.prepare('INSERT INTO secret (v) VALUES (?)').run('classified')
    db.close()

    // Reopen the SAME file with NO key: reading must fail (garbage header).
    const noKey = new PlainDatabase(dbPath)
    expect(() => noKey.prepare('SELECT v FROM secret').get()).toThrow()
    noKey.close()

    // Reopen with a WRONG key: access must fail. SQLCipher rejects the wrong
    // key as soon as the header is decrypted (here, opening the connection),
    // which is itself proof the bytes are encrypted.
    expect(() =>
      openEncryptedDatabase({ path: dbPath, rawKey: Buffer.alloc(32, 0x11) }),
    ).toThrow(/not a database|encrypt/i)
  })

  it('the raw bytes on disk do not contain the plaintext', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey })
    db.exec('CREATE TABLE secret (v TEXT)')
    db.prepare('INSERT INTO secret (v) VALUES (?)').run('TOP-SECRET-NEEDLE')
    db.close()

    const bytes = require('node:fs').readFileSync(dbPath) as Buffer
    expect(bytes.includes(Buffer.from('TOP-SECRET-NEEDLE'))).toBe(false)
  })
})

describe('getAuditDb singleton', () => {
  it('returns the same connection across calls and closeAll disposes it', () => {
    const a = getAuditDb({ userDataDir: baseDir, rawKey })
    const b = getAuditDb({ userDataDir: baseDir, rawKey })

    expect(a).toBe(b)
    expect(existsSync(join(baseDir, 'audit.db'))).toBe(true)

    closeAll()

    // after closeAll a fresh connection is created
    const c = getAuditDb({ userDataDir: baseDir, rawKey })
    expect(c).not.toBe(a)
  })
})
