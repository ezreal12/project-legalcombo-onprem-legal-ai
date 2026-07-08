import { join } from 'node:path'

export interface CorpusPathsContext {
  /** `app.getPath('userData')` — the only writable, per-install location. */
  userDataDir: string
}

export interface CorpusPaths {
  /** Where the downloaded caselaw corpus + ingest artifacts live. */
  corpusDir: string
  /** Where the built hybrid index + `current.json` pointer live. */
  indexDir: string
}

/**
 * Resolve the on-disk locations for the downloaded corpus and its built index.
 *
 * Unlike the bundled GGUF models (which ship read-only in `resourcesPath` on a packaged
 * build — see `resolveModelsDir`), the corpus is DOWNLOADED at install time and rebuilt
 * on refresh, so it must always live in the writable userData directory regardless of
 * packaging. Pure (all inputs passed explicitly) so it is unit-testable without Electron.
 */
export function resolveCorpusPaths({ userDataDir }: CorpusPathsContext): CorpusPaths {
  return {
    corpusDir: join(userDataDir, 'corpus'),
    indexDir: join(userDataDir, 'corpus-index'),
  }
}
