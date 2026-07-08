import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MODEL_CATALOG, EMBEDDING_MODEL } from '../../../src/shared/llm/modelCatalog'
import { CORPUS_FRESHNESS_FILENAME } from '../../../src/shared/corpus/freshnessConfig'
import { CONFIG_FILENAME } from '../../../src/shared/disclaimerConfig'

/**
 * Shared e2e seeding for the DR-008 install wizard (TASK-027).
 *
 * The wizard is a strict ①→⑥ sequence, so reaching a later step in a CI-safe run (no network,
 * no bundled multi-GB GGUFs) requires simulating the earlier steps' persisted state. These
 * helpers write exactly the on-disk markers the main process reads on launch, mirroring a real
 * partially-completed install so the wizard resumes at the intended step.
 */

/**
 * Write non-empty placeholder GGUFs for every catalog tier + the embedding model into the
 * dev models dir (`<userData>/models`), so the bundled-model verification step (②) passes
 * regardless of which tier the host's RAM selects. Content is irrelevant — the check only
 * confirms presence + non-zero size, never parses the file.
 */
export function seedBundledModels(userDataDir: string): void {
  const modelsDir = join(userDataDir, 'models')
  mkdirSync(modelsDir, { recursive: true })
  const filenames = [
    ...Object.values(MODEL_CATALOG).map((spec) => spec.filename),
    EMBEDDING_MODEL.filename,
  ]
  for (const filename of filenames) {
    writeFileSync(join(modelsDir, filename), 'placeholder-gguf')
  }
}

/** Simulate a previously-completed corpus build (step ③) via the freshness marker. */
export function seedCorpusComplete(userDataDir: string, iso = new Date().toISOString()): void {
  writeFileSync(join(userDataDir, CORPUS_FRESHNESS_FILENAME), JSON.stringify({ lastUpdatedAt: iso }))
}

/** Simulate a previously-acknowledged legal disclaimer (step ④). */
export function seedDisclaimerAcknowledged(userDataDir: string): void {
  writeFileSync(
    join(userDataDir, CONFIG_FILENAME),
    JSON.stringify({ acknowledged: true, acknowledgedAt: new Date().toISOString() }),
  )
}
