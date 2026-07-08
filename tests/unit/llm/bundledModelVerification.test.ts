import { describe, it, expect } from 'vitest'
import {
  verifyBundledModels,
  summarizeModelVerification,
  type ModelFilePresence,
} from '../../../src/shared/llm/bundledModelVerification'

const present = (filename: string, sizeBytes = 8_000_000_000): ModelFilePresence => ({
  filename,
  present: true,
  sizeBytes,
})

const missing = (filename: string): ModelFilePresence => ({
  filename,
  present: false,
  sizeBytes: 0,
})

describe('verifyBundledModels', () => {
  it('is ok when both the selected and embedding models are present with content', () => {
    const result = verifyBundledModels({
      selected: present('Qwen3-8B-Q5_K_M.gguf'),
      embedding: present('Qwen3-Embedding-0.6B-Q8_0.gguf'),
    })
    expect(result.ok).toBe(true)
  })

  it('is not ok when the selected (answer) model is missing', () => {
    const result = verifyBundledModels({
      selected: missing('Qwen3-8B-Q5_K_M.gguf'),
      embedding: present('Qwen3-Embedding-0.6B-Q8_0.gguf'),
    })
    expect(result.ok).toBe(false)
  })

  it('is not ok when the embedding (search) model is missing', () => {
    const result = verifyBundledModels({
      selected: present('Qwen3-8B-Q5_K_M.gguf'),
      embedding: missing('Qwen3-Embedding-0.6B-Q8_0.gguf'),
    })
    expect(result.ok).toBe(false)
  })

  it('treats a zero-byte (truncated) file as not present', () => {
    const result = verifyBundledModels({
      selected: { filename: 'Qwen3-8B-Q5_K_M.gguf', present: true, sizeBytes: 0 },
      embedding: present('Qwen3-Embedding-0.6B-Q8_0.gguf'),
    })
    expect(result.ok).toBe(false)
  })
})

describe('summarizeModelVerification — plain language for non-technical users', () => {
  it('reports success with no missing items', () => {
    const view = summarizeModelVerification(
      verifyBundledModels({
        selected: present('Qwen3-8B-Q5_K_M.gguf'),
        embedding: present('Qwen3-Embedding-0.6B-Q8_0.gguf'),
      }),
    )
    expect(view.ok).toBe(true)
    expect(view.missing).toEqual([])
    expect(view.message).toBeTruthy()
  })

  it('describes a missing answer model in plain words, without file paths or jargon', () => {
    const view = summarizeModelVerification(
      verifyBundledModels({
        selected: missing('Qwen3-8B-Q5_K_M.gguf'),
        embedding: present('Qwen3-Embedding-0.6B-Q8_0.gguf'),
      }),
    )
    expect(view.ok).toBe(false)
    expect(view.missing.length).toBe(1)
    const text = view.missing.join(' ')
    // No raw filename, no extension, no absolute path leaking to the user.
    expect(text).not.toContain('.gguf')
    expect(text).not.toContain('/')
    expect(text).not.toMatch(/gguf|Qwen/i)
  })

  it('lists both models when both are missing (e.g. insufficient-tier install)', () => {
    const view = summarizeModelVerification(
      verifyBundledModels({
        selected: missing(''),
        embedding: missing('Qwen3-Embedding-0.6B-Q8_0.gguf'),
      }),
    )
    expect(view.ok).toBe(false)
    expect(view.missing.length).toBe(2)
  })
})
