// Pure IVF-PQ parameter derivation. Kept dependency-free and deterministic so
// the sizing policy (the task's `num_partitions ≈ rows/4096`,
// `num_sub_vectors ≈ dim/8`) is unit-testable without touching LanceDB.
//
// Below MIN_ANN_ROWS we return null → the builder skips ANN index construction
// and keeps exact/brute-force vector search. This is correct (brute force is
// exact) at small/fixture scale and, crucially, means the offline unit suite
// never triggers k-means/PQ codebook training (which needs hundreds of vectors
// and would otherwise fail or be slow).

export interface IvfPqParams {
  numPartitions: number
  numSubVectors: number
}

/** Target rows per IVF partition; numPartitions ≈ rowCount / this. */
export const ROWS_PER_PARTITION = 4096

/**
 * Below this row count we skip IVF-PQ entirely (exact search instead). Set at
 * the PQ codebook floor: product quantization trains a 256-entry codebook per
 * subvector, so fewer than 256 training vectors cannot build a stable index.
 */
export const MIN_ANN_ROWS = 256

/**
 * Compute IVF-PQ params for a corpus of `rowCount` vectors of dimension `dim`,
 * or null when the corpus is too small to index (caller keeps brute-force
 * vector search). numSubVectors is chosen ≈ dim/8 and is always a divisor of
 * dim (a hard PQ requirement — dim must split evenly across subvectors).
 */
export function computeIvfPqParams(rowCount: number, dim: number): IvfPqParams | null {
  if (rowCount < MIN_ANN_ROWS) return null
  return {
    numPartitions: Math.max(1, Math.round(rowCount / ROWS_PER_PARTITION)),
    numSubVectors: chooseSubVectors(dim),
  }
}

/** Largest divisor of `dim` not exceeding the ≈dim/8 target (falls back to 1). */
function chooseSubVectors(dim: number): number {
  const target = Math.max(1, Math.round(dim / 8))
  for (let candidate = target; candidate >= 1; candidate--) {
    if (dim % candidate === 0) return candidate
  }
  return 1
}
