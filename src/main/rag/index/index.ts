// Public surface of the corpus-index module (TASK-010): embedding + LanceDB
// hybrid index build with atomic swap, plus the query-time retriever.

export { buildCorpusIndex, CORPUS_TABLE, BUILD_REPORT_FILE } from './corpusIndexBuilder'
export type { BuildCorpusIndexOptions } from './corpusIndexBuilder'
export { CorpusRetriever, DEFAULT_SEARCH_LIMIT } from './corpusRetriever'
export type { CorpusRetrieverOptions } from './corpusRetriever'
export { computeIvfPqParams, MIN_ANN_ROWS, ROWS_PER_PARTITION } from './indexParams'
export type { IvfPqParams } from './indexParams'
export type { BuildReport } from './buildReport'
export { PeakRssSampler } from './buildReport'
export {
  buildDir,
  readCurrentPointer,
  writeCurrentPointer,
  pruneStaleBuilds,
  BUILDS_DIR,
  CURRENT_POINTER_FILE,
} from './atomicSwap'
export type { CurrentPointer, IndexFs } from './atomicSwap'
export { nodeLanceBinding } from './nodeLanceBinding'
export { nodeIndexFs } from './nodeIndexFs'
export type { LanceBinding, LanceConnection, LanceTable, HybridQuery, LanceRow } from './lanceBinding'
export { buildLanceSchema, toIndexRecord, metadataFromRecord, VECTOR_COLUMN, FTS_COLUMN } from './lanceSchema'
export type { IndexRecord } from './lanceSchema'
// Re-export the reconciliation gate surface (TASK-011) as a convenience so the
// index module's consumers can wire the pre-swap integrity gate from one place.
export {
  createReconcileGate,
  createLiveRefetch,
  ReconciliationAbortedError,
  RECONCILIATION_DIR,
  STATUTE_RECONCILE_SAMPLES,
  DEFAULT_COUNT_CHECK_CONFIG,
} from '../reconcile'
export type {
  ReconcileGate,
  ReconcileGateContext,
  ReconcileGateOptions,
  ReconciliationReport,
  CountCheckResult,
  SampleDiffResult,
} from '../reconcile'
