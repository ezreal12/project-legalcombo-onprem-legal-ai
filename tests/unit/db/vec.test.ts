import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import PlainDatabase from 'better-sqlite3-multiple-ciphers'
import { openEncryptedDatabase, closeAll } from '../../../src/main/db/sqlcipher'
import { getVecExtensionPath, loadVecExtension } from '../../../src/main/db/vec'

let baseDir: string
let dbPath: string
const rawKey = Buffer.alloc(32, 0xab) // deterministic 32-byte raw key

// sqlite-vec accepts a JSON array as a vector literal — the portable encoding.
const vec = (values: number[]): string => JSON.stringify(values)

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-vec-'))
  dbPath = join(baseDir, 'matter.db')
})

afterEach(() => {
  closeAll()
  rmSync(baseDir, { recursive: true, force: true })
})

describe('getVecExtensionPath', () => {
  it('resolves to an on-disk loadable file in dev mode (sanity)', () => {
    const path = getVecExtensionPath()
    expect(existsSync(path)).toBe(true)
  })

  it('rewrites an app.asar path to app.asar.unpacked (the packaging fix)', () => {
    const packaged = join('C:', 'app', 'resources', 'app.asar', 'node_modules', 'sqlite-vec-windows-x64', 'vec0.dll')
    const rewritten = getVecExtensionPath(packaged)
    expect(rewritten).toContain(`app.asar.unpacked${sep}`)
    expect(rewritten).not.toMatch(new RegExp(`app\\.asar\\${sep}`))
  })

  it('leaves a dev-mode path (no app.asar segment) unchanged', () => {
    const dev = join(baseDir, 'node_modules', 'sqlite-vec-linux-x64', 'vec0.so')
    expect(getVecExtensionPath(dev)).toBe(dev)
  })

  it('does not double-rewrite a path that is already unpacked', () => {
    const already = join('C:', 'app', 'resources', 'app.asar.unpacked', 'node_modules', 'sqlite-vec-windows-x64', 'vec0.dll')
    expect(getVecExtensionPath(already)).toBe(already)
  })
})

describe('sqlite-vec on a keyed SQLCipher connection (DR-004 ordering)', () => {
  it('loads the vec extension on a KEYED connection and vec_version() works (core ordering proof on SQLite 3.48)', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey, loadVectorExtension: true })

    // sqlite-vec loaded AFTER PRAGMA key — the mandatory ordering that fails if reversed on 3.48+.
    const version = db.prepare('SELECT vec_version() AS v').get() as { v: string }
    expect(version.v.length).toBeGreaterThan(0)

    // vec0 virtual table must be creatable on the keyed+loaded connection.
    db.exec('CREATE VIRTUAL TABLE vt USING vec0(embedding float[3])')
    db.close()
  })

  it('supports vector insert + KNN nearest-neighbour ordering (dev-mode acceptance)', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey, loadVectorExtension: true })
    db.exec('CREATE VIRTUAL TABLE vt USING vec0(embedding float[3])')

    // vec0 rejects a plain JS number for the rowid primary key (better-sqlite3
    // binds it as a non-integer storage class); bind rowids as BigInt.
    const insert = db.prepare('INSERT INTO vt(rowid, embedding) VALUES (?, ?)')
    insert.run(1n, vec([1, 0, 0]))
    insert.run(2n, vec([0, 1, 0]))
    insert.run(3n, vec([0.9, 0.1, 0]))

    const rows = db
      .prepare('SELECT rowid, distance FROM vt WHERE embedding MATCH ? ORDER BY distance LIMIT 3')
      .all(vec([1, 0, 0])) as Array<{ rowid: number; distance: number }>

    // Nearest to [1,0,0] is itself (1), then the near-parallel (3), then orthogonal (2).
    expect(rows.map((r) => r.rowid)).toEqual([1, 3, 2])
    expect(rows[0].distance).toBeCloseTo(0)
    expect(rows[1].distance).toBeLessThan(rows[2].distance)
    db.close()
  })

  it('has FTS5 compiled in without any separate install (acceptance)', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey, loadVectorExtension: true })

    // Creating an FTS5 table succeeds only if FTS5 is compiled into the build.
    db.exec("CREATE VIRTUAL TABLE docs USING fts5(body)")
    db.prepare('INSERT INTO docs(rowid, body) VALUES (?, ?)').run(1, 'the quick brown fox')
    const hit = db.prepare("SELECT rowid FROM docs WHERE docs MATCH 'brown'").get() as { rowid: number }

    expect(hit.rowid).toBe(1)
    db.close()
  })

  it('keeps vectors encrypted at rest — unreadable without the key, no plaintext needle on disk', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey, loadVectorExtension: true })
    db.exec('CREATE VIRTUAL TABLE vt USING vec0(embedding float[3])')
    db.exec('CREATE TABLE meta (id INTEGER PRIMARY KEY, note TEXT)')
    db.prepare('INSERT INTO vt(rowid, embedding) VALUES (?, ?)').run(1n, vec([1, 0, 0]))
    db.prepare('INSERT INTO meta (note) VALUES (?)').run('MATTER-SECRET-NEEDLE')
    db.close()

    // Reopening the file with NO key must fail — the whole DB (vectors included) is ciphertext.
    const noKey = new PlainDatabase(dbPath)
    expect(() => noKey.prepare('SELECT * FROM sqlite_master').get()).toThrow()
    noKey.close()

    // The plaintext note must not appear in the raw bytes on disk.
    const bytes = readFileSync(dbPath)
    expect(bytes.includes(Buffer.from('MATTER-SECRET-NEEDLE'))).toBe(false)
  })
})

describe('opt-in guard — audit DB must be unaffected', () => {
  it('does NOT load the vec extension when loadVectorExtension is omitted (default off)', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey })

    // Without the opt-in, vec_version() is unknown — proving getAuditDb() stays vec-free.
    expect(() => db.prepare('SELECT vec_version() AS v').get()).toThrow(/no such function|vec_version/i)
    db.close()
  })

  it('loadVecExtension can be applied directly to an already-keyed connection', () => {
    const db = openEncryptedDatabase({ path: dbPath, rawKey })
    expect(() => db.prepare('SELECT vec_version() AS v').get()).toThrow()

    loadVecExtension(db)

    const version = db.prepare('SELECT vec_version() AS v').get() as { v: string }
    expect(version.v.length).toBeGreaterThan(0)
    db.close()
  })
})
