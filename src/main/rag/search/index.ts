// Public surface of the search-orchestrator module (TASK-013): the higher-level
// query pipeline layered on TASK-010's hybrid retriever — parent-child
// expansion, a default-off reranker seam, display-only confidence, and
// search-scope extraction.

export { SearchOrchestrator } from './searchOrchestrator'
export type { SearchOrchestratorOptions } from './searchOrchestrator'
export { identityReranker } from './identityReranker'
export { maxNormalizeConfidence } from './confidence'
export { extractSearchScope } from './searchScope'
export { expandParents } from './parentExpansion'
export type { ExpandedPair } from './parentExpansion'
export { combinedRetriever } from './combinedRetriever'
export type { CombinedRetrieverOptions } from './combinedRetriever'
export { matterSourceRetriever, matterAnchorLabel } from './matterSourceRetriever'
export type { MatterHitSource } from './matterSourceRetriever'
export type {
  ExpandedHit,
  HitLookup,
  OrchestratedSearchResult,
  Reranker,
  SearchScope,
} from '../../../shared/rag/search'
