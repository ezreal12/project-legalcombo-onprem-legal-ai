/**
 * Pure state machine for the research workspace (TASK-016). Extracted out of the
 * React hook so the searching → generating → answer|coverage-gap|error transitions,
 * the prefill-complete signal (DR-002), and the stale-request concurrency guard are
 * unit-testable without a DOM. The hook wires this via `useReducer` and maps the
 * resulting status to aria-live announcements. Mirrors `reportProblemState.ts`.
 */

import type {
  ResearchAnswer,
  ResearchCoverageGap,
  ResearchProgress,
  ResearchStatus,
  SearchScope,
} from './research'

export interface ResearchViewState {
  readonly status: ResearchStatus
  /** The request currently owning the view; stale-request events are ignored. */
  readonly requestId: string | null
  readonly scope: SearchScope | null
  /** True once the first token arrived — flips the UI from "준비 중" to "생성 중". */
  readonly prefillComplete: boolean
  /** Cumulative streamed answer text during generation. */
  readonly streamingText: string
  readonly answer: ResearchAnswer | null
  readonly coverageGap: ResearchCoverageGap | null
  readonly error: string | null
}

export type ResearchAction =
  | { readonly type: 'ask'; readonly requestId: string }
  | { readonly type: 'progress'; readonly progress: ResearchProgress }

export const INITIAL_RESEARCH_VIEW_STATE: ResearchViewState = {
  status: 'idle',
  requestId: null,
  scope: null,
  prefillComplete: false,
  streamingText: '',
  answer: null,
  coverageGap: null,
  error: null,
}

export function researchReducer(
  state: ResearchViewState,
  action: ResearchAction,
): ResearchViewState {
  if (action.type === 'ask') {
    return {
      ...INITIAL_RESEARCH_VIEW_STATE,
      status: 'searching',
      requestId: action.requestId,
    }
  }

  const { progress } = action
  // Concurrency guard: a late event from a superseded run must not clobber the
  // current request's view. The active requestId is set by the latest `ask`.
  if (progress.requestId !== state.requestId) return state

  switch (progress.phase) {
    case 'searching':
      return { ...state, status: 'searching' }
    case 'scope':
      return { ...state, scope: progress.scope }
    case 'generating':
      return { ...state, status: 'generating', prefillComplete: false, streamingText: '' }
    case 'streaming':
      return { ...state, status: 'generating', prefillComplete: true, streamingText: progress.text }
    case 'answer':
      return { ...state, status: 'answer', answer: progress.answer, scope: progress.answer.scope }
    case 'coverage-gap':
      return {
        ...state,
        status: 'coverage-gap',
        coverageGap: progress.result,
        scope: progress.result.scope,
      }
    case 'error':
      return { ...state, status: 'error', error: progress.message }
    default:
      return state
  }
}
