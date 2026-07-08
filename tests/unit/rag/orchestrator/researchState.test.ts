import { describe, it, expect } from 'vitest'
import {
  INITIAL_RESEARCH_VIEW_STATE,
  researchReducer,
} from '../../../../src/shared/rag/researchState'
import type {
  ResearchAnswer,
  ResearchCoverageGap,
  SearchScope,
} from '../../../../src/shared/rag/research'

const SCOPE: SearchScope = { jurisdictions: ['us-tx'], courts: ['texcrimapp'], asOfDate: '2026-06-30' }

const ANSWER: ResearchAnswer = {
  kind: 'answer',
  text: 'Voluntary act required. Tex. Penal Code Sec. 6.01',
  citations: [],
  scope: SCOPE,
}

const GAP: ResearchCoverageGap = {
  kind: 'coverage-gap',
  response: { message: '이 코퍼스에서 찾지 못함', alternativeResources: [] },
  scope: SCOPE,
}

describe('researchReducer', () => {
  it('starts a run: enters searching and clears any prior result', () => {
    const prior = researchReducer(INITIAL_RESEARCH_VIEW_STATE, {
      type: 'progress',
      progress: { requestId: 'old', phase: 'answer', answer: ANSWER },
    })
    // ^ ignored (no active requestId), but assert ask() resets everything regardless
    const state = researchReducer(prior, { type: 'ask', requestId: 'r1' })
    expect(state.status).toBe('searching')
    expect(state.requestId).toBe('r1')
    expect(state.answer).toBeNull()
    expect(state.coverageGap).toBeNull()
    expect(state.error).toBeNull()
    expect(state.streamingText).toBe('')
  })

  it('records the search scope without leaving the searching phase', () => {
    let state = researchReducer(INITIAL_RESEARCH_VIEW_STATE, { type: 'ask', requestId: 'r1' })
    state = researchReducer(state, {
      type: 'progress',
      progress: { requestId: 'r1', phase: 'scope', scope: SCOPE },
    })
    expect(state.scope).toEqual(SCOPE)
    expect(state.status).toBe('searching')
  })

  it('marks prefill complete and accumulates streaming text under the generating phase', () => {
    let state = researchReducer(INITIAL_RESEARCH_VIEW_STATE, { type: 'ask', requestId: 'r1' })
    state = researchReducer(state, { type: 'progress', progress: { requestId: 'r1', phase: 'generating' } })
    expect(state.status).toBe('generating')
    expect(state.prefillComplete).toBe(false)

    state = researchReducer(state, {
      type: 'progress',
      progress: { requestId: 'r1', phase: 'streaming', text: 'Voluntary' },
    })
    expect(state.status).toBe('generating')
    expect(state.prefillComplete).toBe(true)
    expect(state.streamingText).toBe('Voluntary')
  })

  it('transitions to the answer phase with the grounded answer', () => {
    let state = researchReducer(INITIAL_RESEARCH_VIEW_STATE, { type: 'ask', requestId: 'r1' })
    state = researchReducer(state, {
      type: 'progress',
      progress: { requestId: 'r1', phase: 'answer', answer: ANSWER },
    })
    expect(state.status).toBe('answer')
    expect(state.answer).toEqual(ANSWER)
    expect(state.scope).toEqual(SCOPE)
  })

  it('transitions to the coverage-gap phase', () => {
    let state = researchReducer(INITIAL_RESEARCH_VIEW_STATE, { type: 'ask', requestId: 'r1' })
    state = researchReducer(state, {
      type: 'progress',
      progress: { requestId: 'r1', phase: 'coverage-gap', result: GAP },
    })
    expect(state.status).toBe('coverage-gap')
    expect(state.coverageGap).toEqual(GAP)
  })

  it('surfaces an error message', () => {
    let state = researchReducer(INITIAL_RESEARCH_VIEW_STATE, { type: 'ask', requestId: 'r1' })
    state = researchReducer(state, {
      type: 'progress',
      progress: { requestId: 'r1', phase: 'error', message: '연결 끊김' },
    })
    expect(state.status).toBe('error')
    expect(state.error).toBe('연결 끊김')
  })

  it('ignores progress events belonging to a superseded request (concurrency guard)', () => {
    let state = researchReducer(INITIAL_RESEARCH_VIEW_STATE, { type: 'ask', requestId: 'r2' })
    // A late event from the previous run r1 must not overwrite r2's state.
    state = researchReducer(state, {
      type: 'progress',
      progress: { requestId: 'r1', phase: 'answer', answer: ANSWER },
    })
    expect(state.status).toBe('searching')
    expect(state.answer).toBeNull()
  })
})
