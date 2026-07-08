// Shared contract for the TASK-016 research Q&A orchestrator: the hero workflow
// that chains search (TASK-013) → coverage-gap gate (TASK-014) → LLM generation
// (TASK-012) → citation verification (TASK-015) and streams the result to the
// renderer. PURE TYPES ONLY — no runtime code, safe under isolatedModules in both
// tsconfig projects and importable by the renderer.
//
// Renderer-isolation invariant: the renderer only imports these types, calls
// `research:ask`, and consumes `research:progress` push events. The LLM/RAG
// pipeline runs entirely in the main process — the renderer NEVER touches it.

import type { CharSpan } from './chunk'
import type { SearchScope } from './search'
import type { CoverageGapResponse } from './coverageGap'

export type { SearchScope, CoverageGapResponse }

/**
 * One clickable citation rendered inline in the answer. `sourceText` is carried
 * in-memory from the retrieved hit, so a citation click renders local source
 * text with ZERO network/IPC round-trip (PRD-RSCH-REQ-003).
 */
export interface ResearchCitation {
  /** Verbatim citation text as it appears in the answer (used as the button label). */
  readonly label: string
  /** Half-open [start, end) span of the citation within the answer text (UTF-16 units). */
  readonly span: CharSpan
  /** Stable human anchor label of the cited source, e.g. 'Tex. Penal Code Sec. 2.05'. */
  readonly anchorLabel: string
  /** Human title of the source document (case name / statute catchline). */
  readonly documentTitle: string
  /** The local verbatim source text shown when the citation is clicked (no network). */
  readonly sourceText: string
  /** Canonical source URL for reference display only — never fetched. */
  readonly sourceUrl?: string
}

/** A grounded answer: verified text plus its clickable local-source citations. */
export interface ResearchAnswer {
  readonly kind: 'answer'
  /** The answer text after citation verification scrubbed any fabricated citations. */
  readonly text: string
  /** Clickable citations, positioned by span into {@link text}. */
  readonly citations: ResearchCitation[]
  /** Search-scope banner metadata (jurisdiction / courts / as-of date). */
  readonly scope: SearchScope
}

/** An honest coverage-gap outcome shown in place of an ungrounded guess (DR-007). */
export interface ResearchCoverageGap {
  readonly kind: 'coverage-gap'
  readonly response: CoverageGapResponse
  readonly scope: SearchScope
}

/** The terminal outcome of a research request. */
export type ResearchResult = ResearchAnswer | ResearchCoverageGap

/**
 * A single progress event streamed main→renderer over the push channel. The
 * discriminated `phase` drives the workspace state machine and the aria-live
 * announcements; every event carries the `requestId` so a stale in-flight run's
 * events can be ignored after a newer question is asked.
 */
export type ResearchProgress =
  | { readonly requestId: string; readonly phase: 'searching' }
  | { readonly requestId: string; readonly phase: 'scope'; readonly scope: SearchScope }
  | { readonly requestId: string; readonly phase: 'generating' }
  // Emitted on each token once generation begins: `text` is the cumulative answer
  // so far. The first `streaming` event marks prefill-complete (DR-002 progress UI).
  | { readonly requestId: string; readonly phase: 'streaming'; readonly text: string }
  | { readonly requestId: string; readonly phase: 'answer'; readonly answer: ResearchAnswer }
  | { readonly requestId: string; readonly phase: 'coverage-gap'; readonly result: ResearchCoverageGap }
  | { readonly requestId: string; readonly phase: 'error'; readonly message: string }

/** Coarse phase for the workspace view state machine. */
export type ResearchStatus =
  | 'idle'
  | 'searching'
  | 'generating'
  | 'answer'
  | 'coverage-gap'
  | 'error'
