// Display-only confidence normalization for the search orchestrator.
//
// IMPORTANT: RRF (reciprocal-rank fusion) scores are NOT probabilities — they
// are unbounded fused ranks. This maps them onto [0,1] purely so the UI can
// render a relative "how strong is this hit vs. the top one" bar. It must never
// be presented as a probability of correctness in a legal product (§ AR-001
// keeps the reranker off; over-claiming certainty is the failure mode to avoid).
//
// Max-normalize: the strongest hit becomes 1 and every other hit scales by its
// ratio to that max. Non-positive scores clamp to 0.

function clamp01(value: number): number {
  if (value < 0) return 0
  if (value > 1) return 1
  return value
}

/** Max-normalize raw relevance scores into display-only [0,1] confidences. */
export function maxNormalizeConfidence(scores: number[]): number[] {
  const max = Math.max(0, ...scores)
  if (max <= 0) return scores.map(() => 0)
  return scores.map((score) => clamp01(score / max))
}
