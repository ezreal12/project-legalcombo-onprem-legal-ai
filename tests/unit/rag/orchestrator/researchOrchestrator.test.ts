import { describe, it, expect, vi } from 'vitest'
import {
  ResearchOrchestrator,
  type AnswerGeneration,
  type ResearchOrchestratorDeps,
} from '../../../../src/main/rag/orchestrator/researchOrchestrator'
import type { OrchestratedSearchResult, ExpandedHit, SearchScope } from '../../../../src/shared/rag/search'
import type { ChunkMetadata } from '../../../../src/shared/rag/chunk'
import type { RetrievalHit } from '../../../../src/shared/rag/retrieval'
import type { ResearchProgress, ResearchResult } from '../../../../src/shared/rag/research'

const SCOPE: SearchScope = { jurisdictions: ['us-tx'], courts: [], asOfDate: '2026-06-30' }

function statuteHit(): ExpandedHit {
  const metadata: ChunkMetadata = {
    corpusType: 'statute',
    jurisdiction: 'us-tx',
    documentId: 'penal-6.01',
    documentTitle: 'Requirement of Voluntary Act',
    versionTag: 'tlc-2025-07-01',
    effectiveDate: '1994-09-01',
    citations: [],
    anchorLabel: 'Tex. Penal Code Sec. 6.01',
    sectionNumber: '6.01',
    structure: { codeName: 'Penal Code' } as ChunkMetadata['structure'],
  }
  const base: RetrievalHit = {
    id: 'c1',
    score: 1,
    text: 'A person commits an offense only if he voluntarily engages in conduct.',
    metadata,
    parentId: null,
    level: 'parent',
  }
  return { ...base, confidence: 1, parent: null }
}

function fakeSearch(result: OrchestratedSearchResult): ResearchOrchestratorDeps['search'] {
  return vi.fn().mockResolvedValue(result)
}

function fakeGeneration(text: string): AnswerGeneration {
  return {
    generate: vi.fn(async (_input, onToken: (t: string) => void) => {
      onToken(text) // single cumulative chunk marks prefill-complete
      return { text }
    }),
  }
}

function baseDeps(over: Partial<ResearchOrchestratorDeps>): ResearchOrchestratorDeps {
  return {
    search: fakeSearch({ hits: [statuteHit()], scope: SCOPE }),
    generation: fakeGeneration('answer'),
    readConfig: () => ({ confidenceThreshold: 0.6 }),
    ...over,
  }
}

async function run(deps: ResearchOrchestratorDeps): Promise<{
  result: ResearchResult
  events: ResearchProgress[]
}> {
  const events: ResearchProgress[] = []
  const result = await new ResearchOrchestrator(deps).ask('is a voluntary act required?', 'r1', (e) =>
    events.push(e),
  )
  return { result, events }
}

describe('ResearchOrchestrator', () => {
  it('short-circuits to a coverage gap on empty retrieval WITHOUT calling the LLM (avoids wasted generation)', async () => {
    const generation = fakeGeneration('should not run')
    const deps = baseDeps({
      search: fakeSearch({ hits: [], scope: SCOPE }),
      generation,
    })

    const { result, events } = await run(deps)

    expect(result.kind).toBe('coverage-gap')
    expect(generation.generate).not.toHaveBeenCalled()
    // scope banner still emitted even on the gap path
    expect(events.some((e) => e.phase === 'scope')).toBe(true)
    expect(events.at(-1)).toMatchObject({ phase: 'coverage-gap' })
  })

  it('produces a grounded answer with clickable citations when the LLM cites a retrieved source', async () => {
    const deps = baseDeps({
      generation: fakeGeneration('A voluntary act is required. Tex. Penal Code Sec. 6.01.'),
    })

    const { result } = await run(deps)

    expect(result.kind).toBe('answer')
    if (result.kind !== 'answer') throw new Error('expected answer')
    expect(result.text).toContain('Tex. Penal Code Sec. 6.01')
    expect(result.citations).toHaveLength(1)
    expect(result.citations[0].sourceText).toContain('voluntarily engages in conduct')
    expect(result.scope).toEqual(SCOPE)
  })

  it('downgrades to a coverage gap after generation when every citation is fabricated (DR-007 second defense)', async () => {
    const deps = baseDeps({
      generation: fakeGeneration('Under Tex. Family Code Sec. 99.99 the answer is yes.'),
    })

    const { result } = await run(deps)

    expect(result.kind).toBe('coverage-gap')
  })

  it('emits progress phases in order: searching → scope → generating → streaming → answer', async () => {
    const deps = baseDeps({
      generation: fakeGeneration('Grounded. Tex. Penal Code Sec. 6.01.'),
    })

    const { events } = await run(deps)
    const phases = events.map((e) => e.phase)

    expect(phases.indexOf('searching')).toBeLessThan(phases.indexOf('scope'))
    expect(phases.indexOf('scope')).toBeLessThan(phases.indexOf('generating'))
    expect(phases.indexOf('generating')).toBeLessThan(phases.indexOf('streaming'))
    expect(phases.indexOf('streaming')).toBeLessThan(phases.indexOf('answer'))
  })

  it('forwards exactly one coverage-gap decision to the audit listener on the answer path', async () => {
    const auditListener = vi.fn()
    const deps = baseDeps({
      generation: fakeGeneration('Grounded. Tex. Penal Code Sec. 6.01.'),
      auditListener,
    })

    await run(deps)

    expect(auditListener).toHaveBeenCalledTimes(1)
    expect(auditListener).toHaveBeenCalledWith({ coverageGap: false, reasons: [] })
  })

  it('forwards exactly one coverage-gap decision to the audit listener on the empty-retrieval path', async () => {
    const auditListener = vi.fn()
    const deps = baseDeps({
      search: fakeSearch({ hits: [], scope: SCOPE }),
      auditListener,
    })

    await run(deps)

    expect(auditListener).toHaveBeenCalledTimes(1)
    expect(auditListener).toHaveBeenCalledWith({ coverageGap: true, reasons: ['no-hits'] })
  })
})
