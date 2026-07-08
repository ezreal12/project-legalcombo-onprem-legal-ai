import { describe, expect, it } from 'vitest'
import { MIN_ANN_ROWS, computeIvfPqParams } from '../../../../src/main/rag/index/indexParams'

describe('computeIvfPqParams', () => {
  it('returns null below MIN_ANN_ROWS so k-means/PQ training never runs on tiny corpora', () => {
    expect(computeIvfPqParams(MIN_ANN_ROWS - 1, 1024)).toBeNull()
    expect(computeIvfPqParams(0, 1024)).toBeNull()
    expect(computeIvfPqParams(10, 1024)).toBeNull()
  })

  it('returns params at and above MIN_ANN_ROWS', () => {
    expect(computeIvfPqParams(MIN_ANN_ROWS, 1024)).not.toBeNull()
  })

  it('sets numSubVectors ≈ dim/8 for the 1024-dim Qwen3 embedding', () => {
    const params = computeIvfPqParams(1_000_000, 1024)
    expect(params?.numSubVectors).toBe(128)
  })

  it('always chooses a numSubVectors that divides dim (required for product quantization)', () => {
    for (const dim of [1024, 768, 512, 384, 100]) {
      const params = computeIvfPqParams(1_000_000, dim)
      expect(params).not.toBeNull()
      expect(dim % (params as { numSubVectors: number }).numSubVectors).toBe(0)
    }
  })

  it('derives numPartitions ≈ rowCount/4096', () => {
    expect(computeIvfPqParams(4096, 1024)?.numPartitions).toBe(1)
    expect(computeIvfPqParams(8192, 1024)?.numPartitions).toBe(2)
    expect(computeIvfPqParams(100_000, 1024)?.numPartitions).toBe(24)
  })

  it('clamps numPartitions to at least 1 (small-but-indexable corpora round down to 0)', () => {
    const params = computeIvfPqParams(MIN_ANN_ROWS, 1024)
    expect(params?.numPartitions).toBe(1)
  })
})
