import { mkdirSync, rmSync } from 'node:fs'
import type { Database as DatabaseType } from 'better-sqlite3'
import type { MatterRecord, MatterDeleteResult } from '../../shared/matter/matter'
import { MATTER_DELETE_AUDIT_NOTICE } from '../../shared/matter/matter'
import { openEncryptedDatabase } from './sqlcipher'
import { runMigrations } from './migrate'
import { deriveMatterKey } from './matterKey'
import { MatterRegistry } from './matterRegistry'
import { MatterConnectionCache } from './matterConnectionCache'
import { mattersDir, matterDbPath, matterFilePaths } from './matterPaths'
import { matterDocsDir } from '../matterDocs/matterBlobPaths'
import matterVecMigration from './migrations/002-matter-vec'
import matterDocumentsMigration from './migrations/003-matter-documents'
import matterChunksIndexMigration from './migrations/004-matter-chunks-index'
import { evictMatterFromCitationCache } from '../rag/citations/matterCitationRegistry'

/** Default ceiling on simultaneously-open matter connections (LRU-evicted). */
const DEFAULT_MAX_OPEN_CONNECTIONS = 8

export interface MatterServiceOptions {
  /** Directory (Electron `userData`) holding the registry + matters/ files. */
  userDataDir: string
  /** The app DEK. Per-matter subkeys are derived from it; never persisted. */
  dek: Buffer
  /** Max open matter connections before the LRU cache evicts. */
  maxOpenConnections?: number
}

/**
 * CRUD over matters plus their physically-separated, individually-encrypted
 * sqlite-vec stores (TASK-020 / PRD-MTR-REQ-003, DR-003/DR-004).
 *
 * - Each matter gets its own file under `matters/`, keyed with an HKDF subkey of
 *   the DEK so files are cryptographically isolated with zero new key material.
 * - Open connections are pooled through an LRU cache to bound file handles and
 *   avoid re-deriving keys (AC#3).
 * - Deletion closes the connection BEFORE unlinking (Windows file-lock / WAL
 *   safety) and removes the main file plus both `-wal` / `-shm` sidecars (AC#2).
 */
export class MatterService {
  private readonly userDataDir: string
  private readonly dek: Buffer
  private readonly registry: MatterRegistry
  private readonly connections: MatterConnectionCache<DatabaseType>

  constructor(options: MatterServiceOptions) {
    this.userDataDir = options.userDataDir
    this.dek = options.dek
    this.registry = new MatterRegistry({ userDataDir: options.userDataDir, rawKey: options.dek })
    this.connections = new MatterConnectionCache<DatabaseType>({
      maxOpen: options.maxOpenConnections ?? DEFAULT_MAX_OPEN_CONNECTIONS,
      open: (matterId) => this.openMatterDb(matterId),
    })
  }

  /** Number of matter connections currently held open by the LRU cache. */
  get openConnectionCount(): number {
    return this.connections.size
  }

  /**
   * Create a matter: record it in the registry and provision its encrypted,
   * schema-ready sqlite-vec file (AC#1).
   */
  createMatter(title: string): MatterRecord {
    const record = this.registry.create(title)
    // Opening through the cache creates the file and runs the vec/FTS migration.
    this.connections.get(record.matterId)
    return record
  }

  /** All matters. */
  listMatters(): MatterRecord[] {
    return this.registry.list()
  }

  /** The open, schema-ready connection for a matter (opened on demand, pooled). */
  getConnection(matterId: string): DatabaseType {
    return this.connections.get(matterId)
  }

  /**
   * Delete a matter: close its connection first, then remove the main file and
   * both WAL/SHM sidecars, then drop the registry row. Returns the static
   * audit-retention notice for the confirmation UI (no audit row is written —
   * TASK-017 does not exist yet).
   */
  deleteMatter(matterId: string): MatterDeleteResult {
    // Close BEFORE unlinking: on Windows an open file cannot be deleted, and a
    // live WAL keeps the sidecars in use. This ordering is the one real
    // correctness hazard here (see class doc).
    this.connections.evict(matterId)
    // Also purge any resolved chunk content cached process-wide (TASK-022's
    // citation registry cache) — otherwise a deleted matter's plaintext chunk
    // text keeps living in memory until unrelated cache churn evicts it.
    evictMatterFromCitationCache(matterId)
    for (const path of matterFilePaths(this.userDataDir, matterId)) {
      rmSync(path, { force: true })
    }
    // Also remove the matter's encrypted document blobs (TASK-021): the whole
    // matter — DB, sidecars, and original uploads — must leave no trace on disk.
    rmSync(matterDocsDir(this.userDataDir, matterId), { recursive: true, force: true })
    this.registry.delete(matterId)
    return { matterId, auditNotice: MATTER_DELETE_AUDIT_NOTICE }
  }

  /** Close every open matter connection and the registry. Call on shutdown. */
  dispose(): void {
    this.connections.dispose()
    this.registry.close()
  }

  /** Open (creating on first use) and schema-prepare a single matter's DB file. */
  private openMatterDb(matterId: string): DatabaseType {
    mkdirSync(mattersDir(this.userDataDir), { recursive: true })
    const subkey = deriveMatterKey(this.dek, matterId)
    try {
      const db = openEncryptedDatabase({
        path: matterDbPath(this.userDataDir, matterId),
        rawKey: subkey,
        loadVectorExtension: true,
      })
      runMigrations(db, [matterVecMigration, matterDocumentsMigration, matterChunksIndexMigration])
      return db
    } finally {
      // The subkey has been applied to the connection; scrub the transient copy
      // rather than leaving derived key material in memory for GC to reclaim.
      subkey.fill(0)
    }
  }
}
