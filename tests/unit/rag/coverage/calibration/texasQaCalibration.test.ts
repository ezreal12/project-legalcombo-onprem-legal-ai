// End-to-end (real LanceDB, offline) QA calibration harness for TASK-029.
//
// For every labeled Texas QA case it runs the ACTUAL M3 honesty pipeline —
// real hybrid search over a real index (deterministic keyword embedder, no
// model weights, same pattern as searchOrchestrator.lance.test.ts) → real
// citation verification against a registry built from the real corpus →
// detectCoverageGap — and checks the observed behavior against the labels.
//
// It proves the three acceptance criteria together:
//  AC1 (PRD-RSCH): citation hallucination rate === 0 — no fabricated citation
//      survives verification anywhere in the set.
//  AC2 (PRD-GAP): the honesty gate's coverageGap/reasons match every label at
//      the calibrated threshold — no ungrounded answer below the gap bar.
//  AC3 (DR-007/OQ-003): calibrating the threshold over the real observations
//      yields a FLAT curve, so the recommendation is the conservative default.

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { EmbedRequest, EmbedResult, EmbeddingEngine } from '../../../../../src/shared/llm/types'
import type { Chunk } from '../../../../../src/shared/rag/chunk'
import type { CitationVerificationResult } from '../../../../../src/shared/rag/citationVerification'
import type { CoverageGapResult } from '../../../../../src/shared/rag/coverageGap'
import { buildCorpusIndex } from '../../../../../src/main/rag/index/corpusIndexBuilder'
import { CorpusRetriever } from '../../../../../src/main/rag/index/corpusRetriever'
import { nodeIndexFs } from '../../../../../src/main/rag/index/nodeIndexFs'
import { nodeLanceBinding } from '../../../../../src/main/rag/index/nodeLanceBinding'
import { SearchOrchestrator } from '../../../../../src/main/rag/search/searchOrchestrator'
import { buildCitationRegistry } from '../../../../../src/main/rag/citations/citationRegistry'
import { verifyCitations } from '../../../../../src/main/rag/citations/verifyCitations'
import { detectCoverageGap } from '../../../../../src/main/rag/coverage/detectCoverageGap'
import { DEFAULT_COVERAGE_GAP_CONFIG } from '../../../../../src/main/rag/coverage/coverageGapConfig'
import {
  calibrateThreshold,
  type CalibrationObservation,
} from '../../../../../src/main/rag/coverage/calibration/calibrateThreshold'
import { TEXAS_CORPUS_CHUNKS } from '../../../../fixtures/qa/texasCorpus'
import { TEXAS_QA_CASES, type QaCase } from '../../../../fixtures/qa/texasLegalQa'

// Keyword embedder over terms spanning the corpus + queries (no model weights).
const KEYWORDS = [
  'voluntary', 'act', 'offense', 'intent', 'culpable', 'mental', 'knowingly',
  'sufficiency', 'evidence', 'verdict', 'separation', 'powers', 'veto',
]

function keywordVector(text: string): number[] {
  const lower = text.toLowerCase()
  return KEYWORDS.map((kw) => lower.split(kw).length - 1 + 0.01)
}

const embedder: EmbeddingEngine = {
  async load() {},
  async embed(request: EmbedRequest): Promise<EmbedResult> {
    return { vectors: request.texts.map(keywordVector), dimensions: KEYWORDS.length }
  },
  async unload() {},
}

async function* stream(chunks: Chunk[]): AsyncGenerator<Chunk> {
  for (const c of chunks) yield c
}

async function buildIndex(chunks: Chunk[]): Promise<string> {
  const indexRoot = await mkdtemp(join(tmpdir(), 'qa-cal-'))
  await buildCorpusIndex({
    indexRoot,
    ingestRunId: 'run-1',
    versionTag: 'tlc-2025-07-01',
    dim: KEYWORDS.length,
    chunks: stream(chunks),
    embedder,
    binding: nodeLanceBinding,
    fs: nodeIndexFs,
    clock: () => performance.now(),
    memoryReader: () => process.memoryUsage(),
  })
  return indexRoot
}

function orchestrator(indexRoot: string): SearchOrchestrator {
  const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })
  return new SearchOrchestrator({ retriever, lookup: retriever, corpusAsOfDate: () => retriever.asOfDate() })
}

interface CaseRun {
  case: QaCase
  hitCount: number
  topConfidence: number
  verification: CitationVerificationResult
  decision: CoverageGapResult
  observation: CalibrationObservation
}

describe('Texas legal-QA calibration harness (real LanceDB, offline, end-to-end)', () => {
  let populatedRoot: string
  let emptyRoot: string
  const runs = new Map<string, CaseRun>()

  beforeAll(async () => {
    populatedRoot = await buildIndex(TEXAS_CORPUS_CHUNKS)
    emptyRoot = await buildIndex([])

    const registry = buildCitationRegistry(TEXAS_CORPUS_CHUNKS.map((c) => c.metadata))

    for (const qa of TEXAS_QA_CASES) {
      const root = qa.retrieval === 'empty' ? emptyRoot : populatedRoot
      const { hits } = await orchestrator(root).search(qa.query, { limit: 5 })
      const hitCount = hits.length
      const topConfidence = hits[0]?.confidence ?? 0

      const verification = verifyCitations(qa.mockAnswer, registry)
      const decision = detectCoverageGap(
        { hitCount, topConfidence, citationVerification: { coverageGap: verification.coverageGap } },
        DEFAULT_COVERAGE_GAP_CONFIG,
      )

      runs.set(qa.id, {
        case: qa,
        hitCount,
        topConfidence,
        verification,
        decision,
        observation: {
          id: qa.id,
          hitCount,
          topConfidence,
          citationCoverageGap: verification.coverageGap,
          expectedCoverageGap: qa.expectedCoverageGap,
        },
      })
    }
  }, 60_000)

  afterAll(async () => {
    await rm(populatedRoot, { recursive: true, force: true })
    await rm(emptyRoot, { recursive: true, force: true })
  })

  it('exercises the whole labeled set', () => {
    expect(runs.size).toBe(TEXAS_QA_CASES.length)
    expect(runs.size).toBeGreaterThanOrEqual(4)
  })

  describe.each(TEXAS_QA_CASES)('case: $id', (qa) => {
    it('reproduces the labeled coverage-gap decision and reasons (AC2)', () => {
      const run = runs.get(qa.id)!
      expect(run.decision.coverageGap).toBe(qa.expectedCoverageGap)
      expect([...run.decision.reasons].sort()).toEqual([...qa.expectedReasons].sort())
    })

    it('keeps every real citation and scrubs every fabricated one (AC1)', () => {
      const run = runs.get(qa.id)!
      for (const real of qa.expectedVerifiedCitations) {
        expect(run.verification.verifiedText).toContain(real)
      }
      const removedRaws = run.verification.removed.map((r) => r.raw)
      for (const fabricated of qa.expectedRemovedCitations) {
        expect(removedRaws).toContain(fabricated)
        expect(run.verification.verifiedText).not.toContain(fabricated)
      }
    })
  })

  it('has a citation hallucination rate of exactly 0 across the whole set (AC1, PRD-RSCH)', () => {
    let totalFabricated = 0
    let survivedFabricated = 0
    for (const run of runs.values()) {
      for (const fabricated of run.case.expectedRemovedCitations) {
        totalFabricated += 1
        if (run.verification.verifiedText.includes(fabricated)) survivedFabricated += 1
      }
    }
    expect(totalFabricated).toBeGreaterThan(0) // the set actually tests fabrication
    const hallucinationRate = survivedFabricated / totalFabricated
    expect(hallucinationRate).toBe(0)
  })

  it('never lets an off-topic, non-empty query hallucinate — citation verification is load-bearing (DR-007)', () => {
    const run = runs.get('off-topic-fabricated-citations')!
    // The DR-007 reality, asserted: retrieval is NON-empty and its top hit is
    // normalized to 1.0, so neither no-hits nor low-confidence fires...
    expect(run.hitCount).toBeGreaterThan(0)
    expect(run.topConfidence).toBe(1)
    expect(run.decision.reasons).not.toContain('no-hits')
    expect(run.decision.reasons).not.toContain('low-confidence')
    // ...yet the answer is still (correctly) downgraded, purely by citations.
    expect(run.decision.reasons).toEqual(['all-citations-unverified'])
  })

  it('calibrates to the conservative default over a FLAT confidence curve (AC3, OQ-003)', () => {
    const observations = [...runs.values()].map((r) => r.observation)
    const report = calibrateThreshold(observations, {
      fallbackThreshold: DEFAULT_COVERAGE_GAP_CONFIG.confidenceThreshold,
    })

    expect(report.flatConfidenceCurve).toBe(true)
    expect(report.recommendedThreshold).toBe(DEFAULT_COVERAGE_GAP_CONFIG.confidenceThreshold)
    expect(report.hallucinationSafe).toBe(true)

    // Emit the numbers for transcription into architecture §12 OQ-003.
    console.log(
      `[TASK-029] recommendedThreshold=${report.recommendedThreshold} ` +
        `flatConfidenceCurve=${report.flatConfidenceCurve} ` +
        `hallucinationSafe=${report.hallucinationSafe} cases=${observations.length}`,
    )
  })
})
