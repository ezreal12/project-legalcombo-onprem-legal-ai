// Atomic index swap via a current.json pointer — the exact blueprint the
// caselaw ingestion pipeline uses (src/main/ingestion/README.md). Each
// quarterly refresh builds a brand-new, fully-indexed dataset under
// builds/{ingestRunId}/ and only then flips the pointer with a
// temp-write + rename (atomic on a single filesystem). Readers resolve the live
// table through the pointer, so they never observe a half-built index and the
// previous build stays intact for rollback.
//
// fs is injected as a seam (IndexFs) so the naming/pointer/prune logic is
// unit-tested without touching disk; nodeIndexFs wires the real fs/promises.

import { join } from 'node:path'

/** Subdir under the index root that holds one dir per build. */
export const BUILDS_DIR = 'builds'
/** The pointer filename resolved by readers to find the live build. */
export const CURRENT_POINTER_FILE = 'current.json'

export interface CurrentPointer {
  ingestRunId: string
  versionTag: string
  /** Absolute path to the live build dir (a LanceDB dataset). */
  path: string
  builtAt: string
  /** The BuildReport (or a projection of it) for observability/audit. */
  report: unknown
}

/** Minimal filesystem surface the swap logic needs; injected for tests. */
export interface IndexFs {
  readFile(path: string): Promise<string>
  writeFile(path: string, data: string): Promise<void>
  rename(from: string, to: string): Promise<void>
  /** Recursive mkdir (idempotent). */
  mkdir(path: string): Promise<void>
  readdir(path: string): Promise<string[]>
  /** Recursive remove (idempotent). */
  rm(path: string): Promise<void>
}

function isEnoent(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === 'ENOENT'
}

/** The build dir for a given run id: {root}/builds/{ingestRunId}. */
export function buildDir(indexRoot: string, ingestRunId: string): string {
  return join(indexRoot, BUILDS_DIR, ingestRunId)
}

/** Read the live pointer, or null if no build has been published yet. */
export async function readCurrentPointer(indexRoot: string, fs: IndexFs): Promise<CurrentPointer | null> {
  try {
    return JSON.parse(await fs.readFile(join(indexRoot, CURRENT_POINTER_FILE))) as CurrentPointer
  } catch (err) {
    if (isEnoent(err)) return null
    throw err
  }
}

/** Publish a new pointer atomically: write a temp file, then rename it onto
 *  current.json so a reader ever sees only the old or the new pointer. */
export async function writeCurrentPointer(indexRoot: string, pointer: CurrentPointer, fs: IndexFs): Promise<void> {
  await fs.mkdir(indexRoot)
  const finalPath = join(indexRoot, CURRENT_POINTER_FILE)
  const tempPath = `${finalPath}.tmp`
  await fs.writeFile(tempPath, `${JSON.stringify(pointer, null, 2)}\n`)
  await fs.rename(tempPath, finalPath)
}

/** Remove every build dir whose run id is not in `keepIngestRunIds`. Returns
 *  the removed run ids. No-op when nothing has been built yet. */
export async function pruneStaleBuilds(
  indexRoot: string,
  keepIngestRunIds: string[],
  fs: IndexFs,
): Promise<string[]> {
  const buildsRoot = join(indexRoot, BUILDS_DIR)
  let entries: string[]
  try {
    entries = await fs.readdir(buildsRoot)
  } catch (err) {
    if (isEnoent(err)) return []
    throw err
  }
  const keep = new Set(keepIngestRunIds)
  const removed: string[] = []
  for (const entry of entries) {
    if (keep.has(entry)) continue
    await fs.rm(buildDir(indexRoot, entry))
    removed.push(entry)
  }
  return removed
}
