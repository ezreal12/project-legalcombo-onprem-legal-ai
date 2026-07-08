// The TASK-016 research Q&A orchestrator: the hero-workflow pipeline that chains
// the four M3 modules and streams the outcome to the renderer. It runs ENTIRELY
// in the main process (renderer-isolation invariant — the renderer never touches
// the LLM/RAG stack):
//
//   search (TASK-013) → pre-gen coverage gate (TASK-014) → generate (TASK-012)
//                     → citation verification (TASK-015) → post-gen coverage gate
//                     → clickable local citation sources
//
// The pre-generation gate short-circuits empty/low-confidence retrieval BEFORE
// spending a ~25-45s LLM call (OQ-002). The post-generation gate is the DR-007
// second defense: if the model cited only fabricated authorities, the answer is
// downgraded to an honest "not found in this corpus" response. Both gates forward
// exactly one decision to the audit-log seam (M4 replaces the stub listener).

import type { CoverageGapConfig, CoverageGapListener } from '../../../shared/rag/coverageGap'
import type { ExpandedHit, OrchestratedSearchResult } from '../../../shared/rag/search'
import type { ChunkMetadata } from '../../../shared/rag/chunk'
import type {
  ResearchAnswer,
  ResearchCoverageGap,
  ResearchProgress,
  ResearchResult,
} from '../../../shared/rag/research'
import type { CoverageGapResponse, SearchScope } from '../../../shared/rag/research'
import { detectCoverageGap } from '../coverage/detectCoverageGap'
import { buildCitationRegistry } from '../citations/citationRegistry'
import { verifyCitations } from '../citations/verifyCitations'
import { buildResearchPrompt } from './buildResearchPrompt'
import { buildCitationSources } from './buildCitationSources'

/**
 * Answer-generation seam wrapping the LLM. `onToken` receives the CUMULATIVE
 * answer text as it streams; its first invocation marks prefill-complete and
 * drives the DR-002 progress UI. Injected so the orchestrator is unit-testable
 * without a real GGUF / utility process.
 */
export interface AnswerGeneration {
  generate(
    input: { requestId: string; prompt: string },
    onToken: (cumulativeText: string) => void,
  ): Promise<{ text: string }>
}

export interface ResearchOrchestratorDeps {
  /** Orchestrated hybrid search (TASK-013). */
  search: (query: string) => Promise<OrchestratedSearchResult>
  /** LLM answer generation (TASK-012), behind the injectable seam. */
  generation: AnswerGeneration
  /** Live-read coverage-gap threshold config (TASK-014). Re-read per request. */
  readConfig: () => CoverageGapConfig
  /** Audit-log seam (M4/TASK-017). Fires once per request with the final decision. */
  auditListener?: CoverageGapListener
}

export class ResearchOrchestrator {
  constructor(private readonly deps: ResearchOrchestratorDeps) {}

  async ask(
    query: string,
    requestId: string,
    onProgress: (event: ResearchProgress) => void,
  ): Promise<ResearchResult> {
    onProgress({ requestId, phase: 'searching' })
    const { hits, scope } = await this.deps.search(query)
    onProgress({ requestId, phase: 'scope', scope })

    const config = this.deps.readConfig()
    const topConfidence = hits[0]?.confidence ?? 0

    // Pre-generation gate: no citation signal yet, so run without the audit
    // listener and forward manually only if it trips (a clean pass here is not
    // the final decision — the post-gen gate is).
    const preGap = detectCoverageGap({ hitCount: hits.length, topConfidence }, config)
    if (preGap.coverageGap && preGap.response) {
      this.deps.auditListener?.({ coverageGap: true, reasons: preGap.reasons })
      return emitGap(requestId, preGap.response, scope, onProgress)
    }

    onProgress({ requestId, phase: 'generating' })
    const prompt = buildResearchPrompt(query, hits)
    const { text } = await this.deps.generation.generate({ requestId, prompt }, (cumulative) =>
      onProgress({ requestId, phase: 'streaming', text: cumulative }),
    )

    const registry = buildCitationRegistry(collectMetadata(hits))
    const verification = verifyCitations(text, registry)

    // Post-generation gate: the terminal decision, so the audit listener rides
    // this call and fires exactly once for the whole request.
    const postGap = detectCoverageGap(
      {
        hitCount: hits.length,
        topConfidence,
        citationVerification: { coverageGap: verification.coverageGap },
      },
      config,
      this.deps.auditListener,
    )
    if (postGap.coverageGap && postGap.response) {
      return emitGap(requestId, postGap.response, scope, onProgress)
    }

    const answer: ResearchAnswer = {
      kind: 'answer',
      text: verification.verifiedText,
      citations: buildCitationSources(verification.verifiedText, hits),
      scope,
    }
    onProgress({ requestId, phase: 'answer', answer })
    return answer
  }
}

function emitGap(
  requestId: string,
  response: CoverageGapResponse,
  scope: SearchScope,
  onProgress: (event: ResearchProgress) => void,
): ResearchCoverageGap {
  const result: ResearchCoverageGap = { kind: 'coverage-gap', response, scope }
  onProgress({ requestId, phase: 'coverage-gap', result })
  return result
}

/** Yield the citation metadata of every hit (and its expanded parent) for the registry. */
function* collectMetadata(hits: ExpandedHit[]): Iterable<ChunkMetadata> {
  for (const hit of hits) {
    yield hit.metadata
    if (hit.parent) yield hit.parent.metadata
  }
}
