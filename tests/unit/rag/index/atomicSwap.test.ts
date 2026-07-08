import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BUILDS_DIR,
  CURRENT_POINTER_FILE,
  type CurrentPointer,
  type IndexFs,
  buildDir,
  pruneStaleBuilds,
  readCurrentPointer,
  writeCurrentPointer,
} from '../../../../src/main/rag/index/atomicSwap'

/** In-memory IndexFs: files is a path->contents map, dirs a set of dir paths. */
function fakeFs(): IndexFs & { files: Map<string, string>; dirs: Set<string>; renames: string[] } {
  const files = new Map<string, string>()
  const dirs = new Set<string>()
  const renames: string[] = []
  return {
    files,
    dirs,
    renames,
    async readFile(path) {
      const data = files.get(path)
      if (data === undefined) {
        const err = new Error(`ENOENT: ${path}`) as NodeJS.ErrnoException
        err.code = 'ENOENT'
        throw err
      }
      return data
    },
    async writeFile(path, data) {
      files.set(path, data)
    },
    async rename(from, to) {
      const data = files.get(from)
      if (data === undefined) throw new Error(`rename source missing: ${from}`)
      files.delete(from)
      files.set(to, data)
      renames.push(`${from}->${to}`)
    },
    async mkdir(path) {
      dirs.add(path)
    },
    async readdir(path) {
      const prefix = path.endsWith('/') ? path : `${path}/`
      const names = new Set<string>()
      for (const d of dirs) {
        if (d.startsWith(prefix)) names.add(d.slice(prefix.length).split('/')[0])
      }
      // A dir exists if it is itself known or has any children.
      if (!dirs.has(path) && names.size === 0) {
        const err = new Error(`ENOENT: ${path}`) as NodeJS.ErrnoException
        err.code = 'ENOENT'
        throw err
      }
      return [...names]
    },
    async rm(path) {
      for (const d of [...dirs]) if (d === path || d.startsWith(`${path}/`)) dirs.delete(d)
      for (const f of [...files.keys()]) if (f.startsWith(`${path}/`)) files.delete(f)
    },
  }
}

const ROOT = '/idx'
const pointer: CurrentPointer = {
  ingestRunId: 'cl-2025-06-30+20260707T031500Z',
  versionTag: 'cl-2025-06-30',
  path: join(ROOT, BUILDS_DIR, 'cl-2025-06-30+20260707T031500Z'),
  builtAt: '2026-07-07T03:15:00.000Z',
  report: { rowCount: 42 },
}

describe('buildDir', () => {
  it('names the build dir deterministically from the ingestRunId', () => {
    expect(buildDir(ROOT, 'cl-2025-06-30+20260707T031500Z')).toBe(
      join(ROOT, BUILDS_DIR, 'cl-2025-06-30+20260707T031500Z'),
    )
  })
})

describe('readCurrentPointer', () => {
  it('returns null when no pointer exists yet (first build)', async () => {
    expect(await readCurrentPointer(ROOT, fakeFs())).toBeNull()
  })

  it('reads back a written pointer', async () => {
    const fs = fakeFs()
    await writeCurrentPointer(ROOT, pointer, fs)
    expect(await readCurrentPointer(ROOT, fs)).toEqual(pointer)
  })
})

describe('writeCurrentPointer', () => {
  it('writes via a temp file then renames onto current.json (atomic swap, never a partial write)', async () => {
    const fs = fakeFs()
    await writeCurrentPointer(ROOT, pointer, fs)

    const finalPath = join(ROOT, CURRENT_POINTER_FILE)
    expect(fs.files.has(finalPath)).toBe(true)
    expect(fs.renames).toHaveLength(1)
    // The rename target is the live pointer; the source is a distinct temp path.
    const [entry] = fs.renames
    const [from, to] = entry.split('->')
    expect(to).toBe(finalPath)
    expect(from).not.toBe(finalPath)
  })
})

describe('pruneStaleBuilds', () => {
  it('removes build dirs not in the keep set (keep current + previous), leaving the rest', async () => {
    const fs = fakeFs()
    const ids = ['run-a', 'run-b', 'run-c']
    for (const id of ids) fs.dirs.add(buildDir(ROOT, id))

    const removed = await pruneStaleBuilds(ROOT, ['run-b', 'run-c'], fs)

    expect(removed).toEqual(['run-a'])
    expect(fs.dirs.has(buildDir(ROOT, 'run-a'))).toBe(false)
    expect(fs.dirs.has(buildDir(ROOT, 'run-b'))).toBe(true)
    expect(fs.dirs.has(buildDir(ROOT, 'run-c'))).toBe(true)
  })

  it('is a no-op when the builds dir does not exist yet', async () => {
    expect(await pruneStaleBuilds(ROOT, ['x'], fakeFs())).toEqual([])
  })
})
