// Shared coverage-gap contract produced by TASK-014 (coverage-gap detector)
// and consumed downstream by TASK-016 (answer orchestration) + M4 (audit log).
// PURE TYPES ONLY — no runtime code, safe under isolatedModules in both
// tsconfig projects.
//
// The detector is the honesty gate (DR-007, PRD-GAP-REQ-001~003): when a query
// cannot be answered with confidence from the local corpus, it downgrades to an
// explicit "이 코퍼스에서 찾지 못함" (not found in this corpus) response with
// alternative-resource guidance instead of letting the LLM guess.

import type { CitationVerificationResult } from './citationVerification'

/**
 * Tunable configuration for the detector. The threshold is deliberately a
 * config value (persisted to a JSON file, re-read live) rather than a code
 * constant so it can be calibrated without a restart (PRD-GAP-REQ-002, DR-007).
 */
export interface CoverageGapConfig {
  /** Minimum top-hit confidence [0,1] below which retrieval is treated as a gap. */
  readonly confidenceThreshold: number
}

/**
 * The independent defenses that can trip a coverage gap. Multiple may fire at
 * once; they are OR-combined (any one is sufficient — "이중 방어" per DR-007).
 * - no-hits: retrieval returned nothing.
 * - low-confidence: hits exist but the top confidence is below the threshold.
 * - all-citations-unverified: the answer cited authorities but none verified.
 */
export type CoverageGapReason = 'no-hits' | 'low-confidence' | 'all-citations-unverified'

/** The evidence the detector weighs. Confidence is TASK-013's normalized [0,1] score. */
export interface CoverageGapDecisionInput {
  /** Number of retrieved hits after orchestration. */
  hitCount: number
  /** Top hit's normalized confidence [0,1] (TASK-013 `maxNormalizeConfidence`). */
  topConfidence: number
  /**
   * Optional citation-verification signal (TASK-015). Only `coverageGap` is
   * consumed, so the detector does not hard-wire to TASK-015 internals.
   */
  citationVerification?: Pick<CitationVerificationResult, 'coverageGap'> | null
}

/** A fallback research destination surfaced when the local corpus falls short. */
export interface AlternativeResource {
  name: string
  description: string
}

/** The honest gap response presented to the user in place of a guessed answer. */
export interface CoverageGapResponse {
  /** Human-facing message including the literal "이 코퍼스에서 찾지 못함". */
  message: string
  /** Alternative resources (e.g. Fastcase, Casemaker) — PRD-GAP-REQ-003. */
  alternativeResources: AlternativeResource[]
}

/** Outcome of a detection: whether a gap fired, why, and the response (if any). */
export interface CoverageGapResult {
  coverageGap: boolean
  reasons: CoverageGapReason[]
  /** The gap response when `coverageGap` is true; `null` on a clean pass. */
  response: CoverageGapResponse | null
}

/**
 * Event forwarded to the M4 audit log via the orchestrator. The detector only
 * emits it through a callback seam; this task writes no audit-log code.
 */
export interface CoverageGapEvent {
  coverageGap: boolean
  reasons: CoverageGapReason[]
}

/** Optional decision callback so TASK-016 can forward `coverage_gap` to M4. */
export type CoverageGapListener = (event: CoverageGapEvent) => void
