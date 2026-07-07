// Single source of truth: tier -> model file, quant, and RAM footprint.
// Footprint/threshold constants derived from architecture research
// (ARCH-local-llm-packaging §31/41): 7-8B Q4 ~7-9 GB on 16 GB machines,
// 3-4B Q4 ~2.5 GB on 8 GB machines, OS/app overhead reserve kept free.
// These are the single tunable place for all sizing decisions.

import type { ModelTier } from './types'

export const GIB = 1024 ** 3

export type RunnableTier = Exclude<ModelTier, 'insufficient'>

export interface ModelSpec {
  tier: RunnableTier
  filename: string
  quant: string
  paramClass: '7-8B' | '3-4B'
  /** Approximate resident RAM required to load + run this model. */
  requiredBytes: number
}

export const MODEL_CATALOG: Record<RunnableTier, ModelSpec> = {
  'top-q5': {
    tier: 'top-q5',
    filename: 'Qwen3-8B-Q5_K_M.gguf',
    quant: 'Q5_K_M',
    paramClass: '7-8B',
    requiredBytes: 8 * GIB,
  },
  'top-q4': {
    tier: 'top-q4',
    filename: 'Qwen3-8B-Q4_K_M.gguf',
    quant: 'Q4_K_M',
    paramClass: '7-8B',
    requiredBytes: 7 * GIB,
  },
  'fallback-q4': {
    tier: 'fallback-q4',
    filename: 'Qwen3-4B-Q4_K_M.gguf',
    quant: 'Q4_K_M',
    paramClass: '3-4B',
    requiredBytes: 3 * GIB,
  },
}

export const EMBEDDING_MODEL = {
  filename: 'Qwen3-Embedding-0.6B-Q8_0.gguf',
  quant: 'Q8_0',
  dimensions: 1024,
} as const

/** Headroom kept free after loading so the OS/app do not swap. */
export const OVERHEAD_RESERVE_BYTES = 2 * GIB

/** Join modelsDir with the tier's model filename. Path resolution only — no download. */
export function resolveModelPath(tier: RunnableTier, modelsDir: string): string {
  return joinPath(modelsDir, MODEL_CATALOG[tier].filename)
}

export function resolveEmbeddingModelPath(modelsDir: string): string {
  return joinPath(modelsDir, EMBEDDING_MODEL.filename)
}

// Local, OS-agnostic join kept pure (no node:path) so this stays trivially unit-testable.
function joinPath(dir: string, file: string): string {
  return dir.endsWith('/') ? dir + file : dir + '/' + file
}
