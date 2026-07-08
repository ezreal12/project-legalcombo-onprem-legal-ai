import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync, existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MatterService } from '../../../src/main/db/matterService'
import { matterDbPath, matterSidecarPaths } from '../../../src/main/db/matterPaths'
import { deriveMatterKey } from '../../../src/main/db/matterKey'
import { openEncryptedDatabase } from '../../../src/main/db/sqlcipher'
import { MATTER_DELETE_AUDIT_NOTICE } from '../../../src/shared/matter/matter'
import * as matterCitationRegistry from '../../../src/main/rag/citations/matterCitationRegistry'

let userDataDir: string
const dek = Buffer.alloc(32, 0xab)
let service: MatterService

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-matsvc-'))
  service = new MatterService({ userDataDir, dek })
})

afterEach(() => {
  service.dispose()
  rmSync(userDataDir, { recursive: true, force: true })
})

const vec = (values: number[]) => JSON.stringify(values)

describe('MatterService.createMatter', () => {
  it('creates a physically separate DB file for the matter (AC#1)', () => {
    const matter = service.createMatter('Acme v. Globex')
    expect(existsSync(matterDbPath(userDataDir, matter.matterId))).toBe(true)
  })

  it('keys each matter file with its own derived subkey — the plain DEK cannot open it', () => {
    const matter = service.createMatter('Isolated')
    const dbPath = matterDbPath(userDataDir, matter.matterId)

    // Opening with the plain DEK must fail; only the per-matter subkey works.
    expect(() => openEncryptedDatabase({ path: dbPath, rawKey: dek })).toThrow()

    const subkey = deriveMatterKey(dek, matter.matterId)
    const db = openEncryptedDatabase({ path: dbPath, rawKey: subkey })
    expect(() => db.prepare('SELECT 1').get()).not.toThrow()
    db.close()
  })

  it('provisions the vec0 + FTS5 schema so the matter file is immediately usable', () => {
    const matter = service.createMatter('Ready')
    const db = service.getConnection(matter.matterId)

    db.prepare('INSERT INTO chunk_vectors(rowid, embedding) VALUES (?, ?)').run(1n, vec(Array(1024).fill(0).map((_, i) => (i === 0 ? 1 : 0))))
    const hit = db
      .prepare('SELECT rowid FROM chunk_vectors WHERE embedding MATCH ? ORDER BY distance LIMIT 1')
      .get(vec(Array(1024).fill(0).map((_, i) => (i === 0 ? 1 : 0)))) as { rowid: number }
    expect(hit.rowid).toBe(1)
  })

  it('encrypts matter content at rest — no plaintext needle on disk', () => {
    const matter = service.createMatter('Secret')
    const db = service.getConnection(matter.matterId)
    db.prepare(
      'INSERT INTO chunks (chunk_id, document_id, ordinal, content, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run(1, 'doc-1', 0, 'MATTER-BODY-NEEDLE', new Date().toISOString())
    service.dispose()

    const bytes = readFileSync(matterDbPath(userDataDir, matter.matterId))
    expect(bytes.includes(Buffer.from('MATTER-BODY-NEEDLE'))).toBe(false)

    service = new MatterService({ userDataDir, dek }) // so afterEach dispose is valid
  })
})

describe('MatterService documents schema (TASK-021)', () => {
  it('provisions a documents metadata table on each matter file', () => {
    const matter = service.createMatter('Docs')
    const db = service.getConnection(matter.matterId)

    db.prepare(
      `INSERT INTO documents
        (document_id, matter_id, original_name, mime, sha256, blob_path, created_at, chunk_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run('doc-1', matter.matterId, 'brief.pdf', 'application/pdf', 'abc123', 'blob/path', new Date().toISOString(), 4)

    const row = db
      .prepare('SELECT document_id, original_name, chunk_count FROM documents WHERE document_id = ?')
      .get('doc-1')
    expect(row).toEqual({ document_id: 'doc-1', original_name: 'brief.pdf', chunk_count: 4 })
  })
})

describe('MatterService chunks index (TASK-022 perf)', () => {
  it('provisions an index on chunks(document_id, ordinal) so per-anchor citation lookups can index-seek instead of full-scanning', () => {
    const matter = service.createMatter('Indexed')
    const db = service.getConnection(matter.matterId)

    const indexes = (db.pragma('index_list(chunks)') as Array<{ name: string }>).map((i) => i.name)
    expect(indexes).toContain('idx_chunks_document_ordinal')
  })
})

describe('MatterService.getConnection', () => {
  it('reuses the same connection across calls (avoids repeated key derivation)', () => {
    const matter = service.createMatter('Reused')
    expect(service.getConnection(matter.matterId)).toBe(service.getConnection(matter.matterId))
  })

  it('caps open handles at the configured maximum across many matters (AC#3, LRU)', () => {
    const capped = new MatterService({ userDataDir, dek, maxOpenConnections: 3 })
    try {
      for (let i = 0; i < 6; i++) {
        const m = capped.createMatter(`Matter ${i}`)
        capped.getConnection(m.matterId)
      }
      expect(capped.openConnectionCount).toBe(3)
    } finally {
      capped.dispose()
    }
  })
})

describe('MatterService.deleteMatter', () => {
  it('removes the main DB file and both WAL/SHM sidecars (AC#2)', () => {
    const matter = service.createMatter('Doomed')
    const dbPath = matterDbPath(userDataDir, matter.matterId)
    const { wal, shm } = matterSidecarPaths(dbPath)

    // Write through the connection so the WAL/SHM sidecars actually exist on disk.
    const db = service.getConnection(matter.matterId)
    db.prepare(
      'INSERT INTO chunks (chunk_id, document_id, ordinal, content, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run(1, 'doc-1', 0, 'x', new Date().toISOString())
    expect(existsSync(wal)).toBe(true)
    expect(existsSync(shm)).toBe(true)

    service.deleteMatter(matter.matterId)

    expect(existsSync(dbPath)).toBe(false)
    expect(existsSync(wal)).toBe(false)
    expect(existsSync(shm)).toBe(false)
  })

  it('closes the cached connection before unlinking (frees the handle)', () => {
    const matter = service.createMatter('Doomed')
    service.getConnection(matter.matterId)
    expect(service.openConnectionCount).toBe(1)

    service.deleteMatter(matter.matterId)
    expect(service.openConnectionCount).toBe(0)
  })

  it('removes the matter from the registry', () => {
    const matter = service.createMatter('Doomed')
    service.deleteMatter(matter.matterId)
    expect(service.listMatters().map((m) => m.matterId)).not.toContain(matter.matterId)
  })

  it('returns the static audit-retention notice (TASK-017 not yet wired)', () => {
    const matter = service.createMatter('Doomed')
    const result = service.deleteMatter(matter.matterId)
    expect(result).toEqual({ matterId: matter.matterId, auditNotice: MATTER_DELETE_AUDIT_NOTICE })
  })

  it('removes the encrypted document blob directory (TASK-021, PRD-MTR-REQ-003)', () => {
    const matter = service.createMatter('WithDocs')
    const docsDir = join(userDataDir, 'matters', `matter-${matter.matterId}.docs`)
    mkdirSync(docsDir, { recursive: true })
    writeFileSync(join(docsDir, 'doc-1.blob'), Buffer.from('ciphertext'))
    expect(existsSync(docsDir)).toBe(true)

    service.deleteMatter(matter.matterId)

    expect(existsSync(docsDir)).toBe(false)
  })

  it('evicts the deleted matter from the process-wide citation cache (TASK-022 wiring)', () => {
    // Spies on (wraps) the real function rather than stubbing it out, so this
    // proves the wiring — deleteMatter calls evictMatterFromCitationCache with
    // the right matterId — without needing to race deleteMatter's real
    // close-then-rmSync-then-reopen file lifecycle against a fresh connection,
    // the way matterCitationRegistry.test.ts's own eviction test used to
    // (that was flaky under heavy system load and was replaced with a
    // deterministic direct call to evictMatterFromCitationCache).
    const evictSpy = vi.spyOn(matterCitationRegistry, 'evictMatterFromCitationCache')
    const matter = service.createMatter('CacheWiring')

    service.deleteMatter(matter.matterId)

    expect(evictSpy).toHaveBeenCalledWith(matter.matterId)
    evictSpy.mockRestore()
  })

  it('deleting a never-opened matter still removes its files and registry row', () => {
    const matter = service.createMatter('NeverOpened')
    const dbPath = matterDbPath(userDataDir, matter.matterId)
    expect(existsSync(dbPath)).toBe(true)

    service.deleteMatter(matter.matterId)
    expect(existsSync(dbPath)).toBe(false)
    expect(service.listMatters()).toHaveLength(0)
  })
})

describe('MatterService.listMatters', () => {
  it('lists all created matters', () => {
    const a = service.createMatter('A')
    const b = service.createMatter('B')
    const ids = service.listMatters().map((m) => m.matterId)
    expect(ids).toContain(a.matterId)
    expect(ids).toContain(b.matterId)
  })
})
