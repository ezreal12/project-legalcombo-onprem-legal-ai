import { join } from 'node:path'

/**
 * Characters allowed in a matterId. The registry generates UUIDs (hex + `-`),
 * but we accept the broader filename-safe set so ids remain stable if the id
 * scheme changes. Crucially this excludes `/`, `\`, and `.` runs, so a matterId
 * can never escape the matters/ directory (path-traversal guard) when
 * interpolated into a filename.
 */
const SAFE_MATTER_ID = /^[A-Za-z0-9_-]+$/

/** Throw unless `matterId` is safe to interpolate into a filesystem path. */
export function assertSafeMatterId(matterId: string): void {
  if (!SAFE_MATTER_ID.test(matterId)) {
    throw new Error(
      `unsafe matterId ${JSON.stringify(matterId)}: only [A-Za-z0-9_-] are allowed`,
    )
  }
}

/** Directory holding every matter's encrypted sqlite-vec file. */
export function mattersDir(userDataDir: string): string {
  return join(userDataDir, 'matters')
}

/** Absolute path to a matter's encrypted sqlite-vec DB file. */
export function matterDbPath(userDataDir: string, matterId: string): string {
  assertSafeMatterId(matterId)
  return join(mattersDir(userDataDir), `matter-${matterId}.db`)
}

/** The WAL / SHM sidecar paths SQLite creates alongside a WAL-mode DB file. */
export function matterSidecarPaths(dbPath: string): { wal: string; shm: string } {
  return { wal: `${dbPath}-wal`, shm: `${dbPath}-shm` }
}

/**
 * Every physical file backing a matter — main DB plus both sidecars — in the
 * order they should be removed on delete (main first, then sidecars).
 */
export function matterFilePaths(userDataDir: string, matterId: string): string[] {
  const dbPath = matterDbPath(userDataDir, matterId)
  const { wal, shm } = matterSidecarPaths(dbPath)
  return [dbPath, wal, shm]
}
