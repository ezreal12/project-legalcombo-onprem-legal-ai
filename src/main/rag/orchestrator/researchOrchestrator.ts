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
// downgraded to an honest "not found in this corpus" response. Every request
// appends exactly one immutable entry to the M4 audit log (TASK-017), at
// whichever of the three terminal points (pre-gen gap, post-gen gap, clean
// answer) it reaches.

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
import type { AuditLogWriter, AuditRetrievedSource } from '../../../shared/audit/auditLog'
import { DEFAULT_AUDIT_USER_ID } from '../../../shared/audit/auditLog'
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
  /**
   * Append-only audit-log writer (M4/TASK-017). Called once per request, at
   * whichever of the three terminal points (pre-gen gap, post-gen gap, clean
   * answer) the request actually reaches — additive to `auditListener` above,
   * which only carries the coverage-gap decision, not the full entry.
   */
  auditLog?: AuditLogWriter
}

export class ResearchOrchestrator {
  constructor(private readonly deps: ResearchOrchestratorDeps) {}

  async ask(
    query: string,
    requestId: string,
    onProgress: (event: ResearchProgress) => void,
  ): Promise<ResearchResult> {
    onProgress({ requestId, phase: 'searching' })

    // `hits` is captured outside the try so the catch below can still report
    // whichever sources were retrieved before a downstream failure (or `[]`
    // if `search()` itself is what failed).
    let hits: ExpandedHit[] = []
    try {
      const searchResult = await this.deps.search(query)
      hits = searchResult.hits
      const scope = searchResult.scope
      onProgress({ requestId, phase: 'scope', scope })

      const config = this.deps.readConfig()
      const topConfidence = hits[0]?.confidence ?? 0

      // Pre-generation gate: no citation signal yet, so run without the audit
      // listener and forward manually only if it trips (a clean pass here is not
      // the final decision — the post-gen gate is).
      const preGap = detectCoverageGap({ hitCount: hits.length, topConfidence }, config)
      if (preGap.coverageGap && preGap.response) {
        this.deps.auditListener?.({ coverageGap: true, reasons: preGap.reasons })
        this.writeAudit(query, hits, preGap.response.message, true)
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
        this.writeAudit(query, hits, postGap.response.message, true)
        return emitGap(requestId, postGap.response, scope, onProgress)
      }

      const answer: ResearchAnswer = {
        kind: 'answer',
        text: verification.verifiedText,
        citations: buildCitationSources(verification.verifiedText, hits),
        scope,
      }
      this.writeAudit(query, hits, answer.text, false)
      onProgress({ requestId, phase: 'answer', answer })
      return answer
    } catch (err) {
      // A query that reached this method must always leave an audit trace,
      // even when `search()`/`generation.generate()` throws or the request
      // is aborted mid-pipeline — otherwise a query containing a sensitive
      // client fact pattern can vanish without a trace. Record an
      // error-marked entry with whatever sources were retrieved so far, then
      // rethrow unchanged so the caller's error handling is unaffected.
      this.writeAudit(query, hits, `[query-failed] ${errorMessage(err)}`, false)
      throw err
    }
  }

  /**
   * Append one audit-log entry at whichever terminal point the request
   * reached. `matterId` is always `null` today (see `ResearchOrchestratorDeps`
   * doc) — queries aren't matter-scoped yet.
   */
  private writeAudit(
    query: string,
    hits: ExpandedHit[],
    responseText: string,
    coverageGap: boolean,
  ): void {
    this.deps.auditLog?.record({
      userId: DEFAULT_AUDIT_USER_ID,
      matterId: null,
      queryText: query,
      retrievedSources: hits.map(toAuditSource),
      responseText,
      coverageGap,
    })
  }
}

/** Project one hit's citation metadata down to the audit-log's minimal source shape. */
function toAuditSource(hit: ExpandedHit): AuditRetrievedSource {
  return {
    documentId: hit.metadata.documentId,
    documentTitle: hit.metadata.documentTitle,
    anchorLabel: hit.metadata.anchorLabel,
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

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}
