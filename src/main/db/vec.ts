import { sep } from 'node:path'
import * as sqliteVec from 'sqlite-vec'
import type { Database as DatabaseType } from 'better-sqlite3'

/**
 * Resolve the on-disk path of the sqlite-vec loadable (`vec0.so`/`.dll`/`.dylib`)
 * for the current platform, rewriting it for a packaged Electron build.
 *
 * The loadable is a **SQLite C-ABI (dlopen) extension** — independent of the
 * Node/Electron ABI, so it does NOT need `electron-rebuild`. The only
 * packaging-specific risk is that a native/loadable file cannot be `dlopen`'d
 * from *inside* the `app.asar` archive. electron-builder's `asarUnpack` copies
 * matching files out to `app.asar.unpacked/…`; this rewrite points the load at
 * that unpacked copy.
 *
 * In dev mode the resolved path contains no `app.asar` segment, so it is
 * returned unchanged. An already-unpacked path (`app.asar.unpacked`) is left
 * untouched because the segment we match is `app.asar` followed by a path
 * separator — not `app.asar.`.
 *
 * @param loadablePath Override for testing; defaults to the resolved loadable.
 */
export function getVecExtensionPath(loadablePath: string = sqliteVec.getLoadablePath()): string {
  const escapedSep = sep === '\\' ? '\\\\' : sep
  return loadablePath.replace(new RegExp(`app\\.asar(${escapedSep})`), `app.asar.unpacked$1`)
}

/**
 * Load the sqlite-vec extension into an **already-keyed** SQLCipher connection.
 *
 * MUST be called after `PRAGMA key` and before any `vec0` virtual table is
 * created (see {@link openEncryptedDatabase}). Loading an extension before the
 * key is set fails on SQLite 3.48+.
 */
export function loadVecExtension(db: DatabaseType): void {
  db.loadExtension(getVecExtensionPath())
}
