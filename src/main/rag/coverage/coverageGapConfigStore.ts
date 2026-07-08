// Thin main-process store for the coverage-gap threshold config: a small JSON
// file in the app's userData directory, re-read LIVE on every call (no caching)
// so an operator can retune the threshold without restarting the app
// (PRD-GAP-REQ-002 "재시작 없이 조정 가능").
//
// Unlike `disclaimerStore.ts`, this store takes an injected `userDataDir` rather
// than importing electron, so it carries no native/electron coupling and the
// live re-read behavior is directly unit-testable. Production callers pass
// `app.getPath('userData')` (matching how `src/main/index.ts` wires userData).

import { readFileSync } from 'node:fs'
import type { CoverageGapConfig } from '../../../shared/rag/coverageGap'
import { coverageGapConfigPath, parseCoverageGapConfig } from './coverageGapConfig'

/**
 * Read the current threshold config. Re-reads the file on every call — a missing
 * or corrupt file is tolerated and falls back to the conservative default.
 */
export function readCoverageGapConfig(userDataDir: string): CoverageGapConfig {
  let raw: string | null
  try {
    raw = readFileSync(coverageGapConfigPath(userDataDir), 'utf-8')
  } catch {
    raw = null // ENOENT (never configured) or unreadable → conservative default
  }
  return parseCoverageGapConfig(raw)
}
