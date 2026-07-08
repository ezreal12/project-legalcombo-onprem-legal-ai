import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import PlainDatabase from 'better-sqlite3-multiple-ciphers'
import { MatterRegistry } from '../../../src/main/db/matterRegistry'

let userDataDir: string
const rawKey = Buffer.alloc(32, 0xab)
let registry: MatterRegistry

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-matreg-'))
  registry = new MatterRegistry({ userDataDir, rawKey })
})

afterEach(() => {
  registry.close()
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('MatterRegistry', () => {
  it('creates a matter with a generated id, the given title, and a timestamp', () => {
    const record = registry.create('Acme v. Globex')

    expect(record.matterId).toMatch(/^[0-9a-f-]{36}$/)
    expect(record.title).toBe('Acme v. Globex')
    expect(Number.isNaN(Date.parse(record.createdAt))).toBe(false)
  })

  it('lists created matters', () => {
    const a = registry.create('Matter A')
    const b = registry.create('Matter B')

    const ids = registry.list().map((m) => m.matterId)
    expect(ids).toContain(a.matterId)
    expect(ids).toContain(b.matterId)
  })

  it('gets a matter by id and returns undefined for an unknown id', () => {
    const record = registry.create('Findable')
    expect(registry.get(record.matterId)).toEqual(record)
    expect(registry.get('does-not-exist')).toBeUndefined()
  })

  it('deletes a matter from the registry', () => {
    const record = registry.create('Doomed')
    registry.delete(record.matterId)
    expect(registry.get(record.matterId)).toBeUndefined()
    expect(registry.list()).toHaveLength(0)
  })

  it('generates unique ids for each matter', () => {
    const ids = new Set(Array.from({ length: 5 }, () => registry.create('dup').matterId))
    expect(ids.size).toBe(5)
  })

  it('persists across reopen with the same key (survives a restart)', () => {
    const record = registry.create('Persisted')
    registry.close()

    const reopened = new MatterRegistry({ userDataDir, rawKey })
    expect(reopened.get(record.matterId)?.title).toBe('Persisted')
    reopened.close()
  })

  it('encrypts titles at rest — the privileged client name is not on disk in plaintext', () => {
    registry.create('SECRET-CLIENT-NEEDLE')
    registry.close()

    const dbPath = join(userDataDir, 'matters.db')
    expect(existsSync(dbPath)).toBe(true)

    // Reopening with no key must fail: the whole registry file is ciphertext.
    const noKey = new PlainDatabase(dbPath)
    expect(() => noKey.prepare('SELECT * FROM sqlite_master').get()).toThrow()
    noKey.close()

    // The plaintext title must not appear anywhere in the raw bytes.
    const bytes = readFileSync(dbPath)
    expect(bytes.includes(Buffer.from('SECRET-CLIENT-NEEDLE'))).toBe(false)

    // Reopen registry so afterEach close() is valid.
    registry = new MatterRegistry({ userDataDir, rawKey })
  })
})
