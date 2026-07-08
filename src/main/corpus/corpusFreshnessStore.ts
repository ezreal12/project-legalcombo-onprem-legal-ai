import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import {
  type CorpusFreshnessState,
  corpusFreshnessFilePath,
  parseFreshness,
  serializeFreshness,
  withLastUpdatedAt,
} from '../../shared/corpus/freshnessConfig'

/**
 * Main-process persistence for the corpus-freshness marker: a small JSON file in the
 * app's userData directory. Mirrors `disclaimerStore.ts` (atomic temp-write + rename)
 * but takes `userDataDir` explicitly rather than reaching for `app.getPath('userData')`,
 * so it is unit-testable under Vitest-node without an Electron runtime.
 *
 * Written only when a corpus build completes successfully (the orchestrator calls
 * `recordCorpusFreshness` on its `complete` phase, never on `error`), so the timestamp
 * always reflects a fully-swapped, queryable corpus.
 */

/** Read the persisted freshness state. A missing or corrupt marker is tolerated as never-updated. */
export function readCorpusFreshness(userDataDir: string): CorpusFreshnessState {
  let raw: string | null
  try {
    raw = readFileSync(corpusFreshnessFilePath(userDataDir), 'utf-8')
  } catch {
    raw = null // ENOENT (never built) or unreadable → never-updated
  }
  return parseFreshness(raw)
}

/** Persist the last-updated timestamp (atomic temp-write + rename) and return the new state. */
export function recordCorpusFreshness(userDataDir: string, lastUpdatedAt: string): CorpusFreshnessState {
  const next = withLastUpdatedAt(lastUpdatedAt)
  const target = corpusFreshnessFilePath(userDataDir)
  const tmp = `${target}.tmp`
  writeFileSync(tmp, serializeFreshness(next), 'utf-8')
  renameSync(tmp, target)
  return next
}
