// Public surface of the research Q&A orchestrator (TASK-016): the hero-workflow
// pipeline chaining search → coverage gate → LLM generation → citation
// verification, plus the pure prompt/citation-source builders and the LLM
// generation adapter. Runs entirely in the main process.

export { ResearchOrchestrator } from './researchOrchestrator'
export type {
  AnswerGeneration,
  ResearchOrchestratorDeps,
} from './researchOrchestrator'
export { buildResearchPrompt, RESEARCH_SYSTEM_INSTRUCTION } from './buildResearchPrompt'
export { buildCitationSources } from './buildCitationSources'
export {
  createLlmAnswerGeneration,
  type StreamingLlm,
  type LlmAnswerGenerationOptions,
  type AbortableAnswerGeneration,
} from './llmAnswerGeneration'
export { noopResearchAuditListener } from './auditLogStub'
export {
  createLlmCorpusEmbedder,
  type EmbeddingCapableService,
} from './llmCorpusEmbedder'
