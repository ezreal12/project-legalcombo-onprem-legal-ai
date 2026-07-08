import { describe, it, expect } from 'vitest'
import { buildResearchPrompt } from '../../../../src/main/rag/orchestrator/buildResearchPrompt'
import { MAX_PROMPT_LENGTH } from '../../../../src/shared/llm/types'
import type { ExpandedHit } from '../../../../src/shared/rag/search'
import type { ChunkMetadata } from '../../../../src/shared/rag/chunk'
import type { RetrievalHit } from '../../../../src/shared/rag/retrieval'

function meta(overrides: Partial<ChunkMetadata> = {}): ChunkMetadata {
  return {
    corpusType: 'statute',
    jurisdiction: 'us-tx',
    documentId: 'doc-1',
    documentTitle: 'Requirement of Voluntary Act',
    versionTag: 'tlc-2025-07-01',
    effectiveDate: '1994-09-01',
    citations: [],
    anchorLabel: 'Tex. Penal Code Sec. 6.01',
    ...overrides,
  }
}

function hit(overrides: Partial<ExpandedHit> = {}): ExpandedHit {
  const base: RetrievalHit = {
    id: 'c1',
    score: 1,
    text: 'A person commits an offense only if he voluntarily engages in conduct.',
    metadata: meta(),
    parentId: null,
    level: 'child',
  }
  return { ...base, confidence: 1, parent: null, ...overrides }
}

describe('buildResearchPrompt', () => {
  it('embeds the user question', () => {
    const prompt = buildResearchPrompt('Is a voluntary act required?', [hit()])
    expect(prompt).toContain('Is a voluntary act required?')
  })

  it('includes each hit anchor label and its source text as context', () => {
    const prompt = buildResearchPrompt('q', [hit()])
    expect(prompt).toContain('Tex. Penal Code Sec. 6.01')
    expect(prompt).toContain('voluntarily engages in conduct')
  })

  it('prefers the expanded parent section text over the matched child text', () => {
    const parent: RetrievalHit = {
      id: 'p1',
      score: 0.9,
      text: 'FULL PARENT SECTION: the entire statutory section text.',
      metadata: meta(),
      parentId: null,
      level: 'parent',
    }
    const prompt = buildResearchPrompt('q', [hit({ parent })])
    expect(prompt).toContain('FULL PARENT SECTION')
    expect(prompt).not.toContain('voluntarily engages in conduct')
  })

  it('instructs Texas-law-only, context-only answering with per-claim citations (DR-007, REQ-002)', () => {
    const prompt = buildResearchPrompt('q', [hit()])
    // Grounding instruction must forbid outside knowledge and require a citation per claim.
    expect(prompt).toMatch(/Texas/i)
    expect(prompt).toMatch(/context|provided sources|아래/i)
    expect(prompt).toMatch(/cit/i)
  })

  it('bounds the prompt to MAX_PROMPT_LENGTH even with an oversized corpus context', () => {
    const huge = hit({ text: 'x'.repeat(MAX_PROMPT_LENGTH * 2) })
    const prompt = buildResearchPrompt('q', [huge])
    expect(prompt.length).toBeLessThanOrEqual(MAX_PROMPT_LENGTH)
  })

  it('still produces a usable prompt when there is no retrieved context', () => {
    const prompt = buildResearchPrompt('q', [])
    expect(prompt).toContain('q')
    expect(prompt.length).toBeLessThanOrEqual(MAX_PROMPT_LENGTH)
  })
})
