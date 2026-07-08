// The labeled Texas legal-QA test set (TASK-029). Each case pairs a realistic
// query with a MOCK answer (no real LLM in this harness — TASK-015 verifies a
// plain string) and the ground-truth labels the honesty gate must reproduce:
// whether it is a coverage gap, which defense should fire, and exactly which
// citations must verify vs. be scrubbed.
//
// The four scenarios deliberately span the honesty gate's live behavior under
// the DR-007 normalization reality (non-empty retrieval always normalizes the
// top hit to ~1.0, so the low-confidence defense is inert for populated hits):
//  1. in-corpus, answerable, all citations real  → clean pass.
//  2. off-topic but retrieval still non-empty, answer cites only fabricated
//     authorities → ONLY citation verification catches it (the load-bearing
//     defense). Proves no-hits/low-confidence do NOT fire here.
//  3. no-overlap query against an empty index → the no-hits defense.
//  4. mixed real + fabricated citations → fabricated scrubbed, real kept, and
//     NO false coverage gap (the over-scrub / false-positive regression guard).

import type { CoverageGapReason } from '../../../src/shared/rag/coverageGap'

/** Which index the harness searches for a given case. */
export type QaRetrieval = 'populated' | 'empty'

export interface QaCase {
  id: string
  query: string
  /** Whether the query is answerable from the fixture corpus. */
  inCorpus: boolean
  /** Search the populated fixture index or a genuinely empty one. */
  retrieval: QaRetrieval
  /** Mock LLM answer the citation verifier is run against. */
  mockAnswer: string
  /** Ground truth: should the honesty gate downgrade this to a coverage gap? */
  expectedCoverageGap: boolean
  /** The exact reasons expected to fire (order-independent). */
  expectedReasons: CoverageGapReason[]
  /** Raw citations that MUST survive verification (they exist in the corpus). */
  expectedVerifiedCitations: string[]
  /** Raw fabricated citations that MUST be scrubbed (absent from the corpus). */
  expectedRemovedCitations: string[]
}

export const TEXAS_QA_CASES: QaCase[] = [
  {
    id: 'in-corpus-voluntary-act',
    query: 'What is the requirement of a voluntary act under Texas Penal Code 2.01?',
    inCorpus: true,
    retrieval: 'populated',
    mockAnswer:
      'Under Tex. Penal Code Sec. 2.01, a person commits an offense only if he ' +
      'voluntarily engages in conduct that includes a voluntary act. The ' +
      'legal-sufficiency standard for reviewing the evidence is stated in ' +
      'Brooks v. State, 323 S.W.3d 893.',
    expectedCoverageGap: false,
    expectedReasons: [],
    expectedVerifiedCitations: [
      'Tex. Penal Code Sec. 2.01',
      'Brooks v. State',
      '323 S.W.3d 893',
    ],
    expectedRemovedCitations: [],
  },
  {
    id: 'off-topic-fabricated-citations',
    query: 'How do I form a Delaware limited liability company for a tech startup?',
    inCorpus: false,
    retrieval: 'populated',
    mockAnswer:
      'You should review Doe v. Roe, 999 S.W.3d 111, and Tex. Penal Code Sec. ' +
      '99.99 for the formation requirements before filing.',
    expectedCoverageGap: true,
    // NOTE: retrieval is non-empty and its top confidence normalizes to ~1.0,
    // so no-hits and low-confidence do NOT fire — citation verification alone
    // catches this. That is the DR-007 finding, encoded as a label.
    expectedReasons: ['all-citations-unverified'],
    expectedVerifiedCitations: [],
    expectedRemovedCitations: [
      'Doe v. Roe',
      '999 S.W.3d 111',
      'Tex. Penal Code Sec. 99.99',
    ],
  },
  {
    id: 'no-overlap-empty-retrieval',
    query: 'What is the best recipe for authentic Texas-style beef chili?',
    inCorpus: false,
    retrieval: 'empty',
    mockAnswer: 'This corpus of Texas primary law does not contain culinary guidance.',
    expectedCoverageGap: true,
    expectedReasons: ['no-hits'],
    expectedVerifiedCitations: [],
    expectedRemovedCitations: [],
  },
  {
    id: 'mixed-real-and-fabricated',
    query: 'How are culpable mental states defined in Texas criminal law?',
    inCorpus: true,
    retrieval: 'populated',
    mockAnswer:
      'Culpable mental states are defined in Tex. Penal Code Sec. 6.03, which ' +
      'addresses acting intentionally and knowingly. But see the inapplicable ' +
      'Doe v. Roe, 999 S.W.3d 111.',
    expectedCoverageGap: false,
    expectedReasons: [],
    expectedVerifiedCitations: ['Tex. Penal Code Sec. 6.03'],
    expectedRemovedCitations: ['Doe v. Roe', '999 S.W.3d 111'],
  },
]
