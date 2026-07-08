import { describe, it, expect } from 'vitest'
import { join } from 'node:path'
import {
  mattersDir,
  matterDbPath,
  matterSidecarPaths,
  matterFilePaths,
  assertSafeMatterId,
} from '../../../src/main/db/matterPaths'

const userData = join('/tmp', 'lc-userdata')

describe('matterPaths', () => {
  it('places matter DB files in a dedicated matters/ subdirectory', () => {
    expect(mattersDir(userData)).toBe(join(userData, 'matters'))
  })

  it('builds a per-matter DB file path namespaced by matterId', () => {
    expect(matterDbPath(userData, 'abc-123')).toBe(join(userData, 'matters', 'matter-abc-123.db'))
  })

  it('derives the -wal / -shm sidecar paths from the DB path', () => {
    const dbPath = matterDbPath(userData, 'abc-123')
    expect(matterSidecarPaths(dbPath)).toEqual({ wal: `${dbPath}-wal`, shm: `${dbPath}-shm` })
  })

  it('lists all three physical files (main + WAL + SHM) for complete deletion', () => {
    const dbPath = matterDbPath(userData, 'abc-123')
    expect(matterFilePaths(userData, 'abc-123')).toEqual([dbPath, `${dbPath}-wal`, `${dbPath}-shm`])
  })

  it('rejects a matterId containing path separators (path-traversal guard)', () => {
    expect(() => assertSafeMatterId('../secret')).toThrow(/matterId/i)
    expect(() => assertSafeMatterId('a/b')).toThrow(/matterId/i)
    expect(() => matterDbPath(userData, '..')).toThrow(/matterId/i)
  })

  it('accepts UUID-shaped ids (what the registry actually generates)', () => {
    expect(() => assertSafeMatterId('3f2504e0-4f89-41d3-9a0c-0305e82c3301')).not.toThrow()
  })
})
