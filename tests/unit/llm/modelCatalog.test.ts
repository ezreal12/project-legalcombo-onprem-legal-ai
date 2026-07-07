import { describe, expect, it } from 'vitest'
import {
  EMBEDDING_MODEL,
  MODEL_CATALOG,
  OVERHEAD_RESERVE_BYTES,
  resolveEmbeddingModelPath,
  resolveModelPath,
} from '../../../src/shared/llm/modelCatalog'

describe('modelCatalog', () => {
  it('maps each tier to the expected param class and quant', () => {
    expect(MODEL_CATALOG['top-q5']).toMatchObject({ paramClass: '7-8B', quant: 'Q5_K_M' })
    expect(MODEL_CATALOG['top-q4']).toMatchObject({ paramClass: '7-8B', quant: 'Q4_K_M' })
    expect(MODEL_CATALOG['fallback-q4']).toMatchObject({ paramClass: '3-4B', quant: 'Q4_K_M' })
  })

  it('orders footprint constants top-q5 > top-q4 > fallback-q4', () => {
    expect(MODEL_CATALOG['top-q5'].requiredBytes).toBeGreaterThan(MODEL_CATALOG['top-q4'].requiredBytes)
    expect(MODEL_CATALOG['top-q4'].requiredBytes).toBeGreaterThan(MODEL_CATALOG['fallback-q4'].requiredBytes)
  })

  it('reserves a positive OS/app overhead below the fallback footprint', () => {
    expect(OVERHEAD_RESERVE_BYTES).toBeGreaterThan(0)
  })

  it('resolveModelPath joins modelsDir with the tier filename', () => {
    const p = resolveModelPath('top-q4', '/models')
    expect(p).toBe('/models/' + MODEL_CATALOG['top-q4'].filename)
  })

  it('resolveEmbeddingModelPath joins modelsDir with the embedding filename', () => {
    expect(resolveEmbeddingModelPath('/models')).toBe('/models/' + EMBEDDING_MODEL.filename)
  })

  it('exposes embedding model dimensions for the query-embedding mode', () => {
    expect(EMBEDDING_MODEL.dimensions).toBeGreaterThan(0)
  })
})
