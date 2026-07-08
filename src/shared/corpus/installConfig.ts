/**
 * Plain-data configuration for a corpus install run. Passed from main to the corpus
 * utilityProcess (JSON-serialized over argv), so it must stay Electron-free and structurally
 * clonable — no functions, no class instances.
 */
export interface CorpusInstallConfig {
  /** userData root; the freshness marker is written here on completion. */
  userDataDir: string
  /** Where the downloaded caselaw corpus + ingest artifacts land. */
  corpusDir: string
  /** Where the built hybrid index + `current.json` pointer land. */
  indexDir: string
  /** Directory holding the bundled GGUF embedding model. */
  modelsDir: string
  /** CourtListener quarterly snapshot date (YYYY-MM-DD). */
  snapshotDate: string
  /** Texas court codes to ingest (e.g. tex, texapp, texcrimapp). */
  courtCodes: string[]
  /** Optional cap on emitted documents for a bounded smoke slice (undefined = full build). */
  limit?: number
}
