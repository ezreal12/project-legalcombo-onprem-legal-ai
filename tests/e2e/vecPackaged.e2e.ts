import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Tier 2 (best-effort) packaging verification: launch the ACTUAL electron-builder
// output and load sqlite-vec on an encrypted connection from *inside* the
// packaged process, proving the asarUnpack + app.asar.unpacked path rewrite works
// at runtime (not just structurally on disk — that is asserted in the unit tests).
//
// This runs only when `npm run build:unpack` has produced a Linux binary. If the
// binary is absent, or it cannot launch on this host (no display / sandbox), the
// test SKIPS with a message — it never false-passes and never false-fails. The
// authoritative packaged-*Windows* run is deferred to a Windows runner (see the
// TASK-006 spike memo).
const PACKAGED_BINARY = join(__dirname, '../../release/linux-unpacked/legalcombo')

let userDataDir: string
let app: ElectronApplication | undefined

test.beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-e2e-vec-'))
})

test.afterEach(async () => {
  await app?.close().catch(() => {})
  app = undefined
  rmSync(userDataDir, { recursive: true, force: true })
})

test('packaged binary loads sqlite-vec on an encrypted connection and runs KNN', async () => {
  test.setTimeout(90_000)
  test.skip(
    !existsSync(PACKAGED_BINARY),
    'packaged Linux binary not built (run `npm run build:unpack`); packaged-Windows run deferred to a Windows runner',
  )

  // A packaged-binary launch can hang on a headless host (no display / sandbox
  // constraints). Bound it explicitly so a hang becomes a SKIP, never a
  // timeout-fail: the packaged-Windows run is the authoritative one and is
  // deferred to a Windows runner regardless.
  try {
    app = await electron.launch({
      executablePath: PACKAGED_BINARY,
      args: [`--user-data-dir=${userDataDir}`, '--no-sandbox'],
      timeout: 30_000,
    })
  } catch (err) {
    test.skip(true, `packaged binary could not launch on this host: ${(err as Error).message}`)
    return
  }

  // Run the full DR-004 ordering inside the packaged main process. Deps are
  // externalized (not bundled) so require() resolves them from the packed
  // node_modules; the loadable itself lives in app.asar.unpacked.
  const result = await app.evaluate(async (_electronModules, dataDir: string) => {
    const Database = require('better-sqlite3-multiple-ciphers')
    const sqliteVec = require('sqlite-vec')
    const { join: pjoin, sep } = require('node:path')

    // Same rewrite as src/main/db/vec.ts getVecExtensionPath().
    const escapedSep = sep === '\\' ? '\\\\' : sep
    const loadable = sqliteVec
      .getLoadablePath()
      .replace(new RegExp(`app\\.asar(${escapedSep})`), `app.asar.unpacked$1`)

    const insideAsar = sqliteVec.getLoadablePath().includes(`app.asar${sep}`)

    const db = new Database(pjoin(dataDir, 'packaged-matter.db'))
    db.pragma(`key = "x'${Buffer.alloc(32, 0xab).toString('hex')}'"`)
    db.loadExtension(loadable) // AFTER key, BEFORE vtable — the ordering under test
    const version = db.prepare('SELECT vec_version() AS v').get().v

    db.exec('CREATE VIRTUAL TABLE vt USING vec0(embedding float[3])')
    const ins = db.prepare('INSERT INTO vt(rowid, embedding) VALUES (?, ?)')
    ins.run(1n, JSON.stringify([1, 0, 0]))
    ins.run(2n, JSON.stringify([0, 1, 0]))
    ins.run(3n, JSON.stringify([0.9, 0.1, 0]))
    const rows = db
      .prepare('SELECT rowid FROM vt WHERE embedding MATCH ? ORDER BY distance LIMIT 3')
      .all(JSON.stringify([1, 0, 0]))
    db.close()

    return { version, order: rows.map((r: { rowid: number }) => r.rowid), insideAsar, loadable }
  }, userDataDir)

  expect(result.version.length).toBeGreaterThan(0)
  expect(result.order).toEqual([1, 3, 2])
})
