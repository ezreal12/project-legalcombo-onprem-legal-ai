// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ResearchWorkspaceView } from '../../../src/renderer/src/components/ResearchWorkspace'
import { INITIAL_RESEARCH_VIEW_STATE, type ResearchViewState } from '../../../src/shared/rag/researchState'
import { QUESTION_INPUT_LABEL } from '../../../src/renderer/src/research/text'
import type { ResearchAnswer, ResearchCoverageGap, SearchScope } from '../../../src/shared/rag/research'

const SCOPE: SearchScope = { jurisdictions: ['us-tx'], courts: ['texcrimapp'], asOfDate: '2026-06-30' }

const ANSWER_TEXT = 'A voluntary act is required. Tex. Penal Code Sec. 6.01.'
const CITE_LABEL = 'Tex. Penal Code Sec. 6.01'
const CITE_START = ANSWER_TEXT.indexOf(CITE_LABEL)

const ANSWER: ResearchAnswer = {
  kind: 'answer',
  text: ANSWER_TEXT,
  scope: SCOPE,
  citations: [
    {
      label: CITE_LABEL,
      span: { start: CITE_START, end: CITE_START + CITE_LABEL.length },
      anchorLabel: CITE_LABEL,
      documentTitle: 'Requirement of Voluntary Act',
      sourceText: 'A person commits an offense only if he voluntarily engages in conduct.',
    },
  ],
}

const GAP: ResearchCoverageGap = {
  kind: 'coverage-gap',
  scope: SCOPE,
  response: {
    message: '이 코퍼스에서 찾지 못함: 관련 자료를 찾지 못했습니다.',
    alternativeResources: [
      { name: 'Fastcase', description: '법률 조사 데이터베이스' },
      { name: 'Casemaker', description: '판례 검색 서비스' },
    ],
  },
}

function state(over: Partial<ResearchViewState>): ResearchViewState {
  return { ...INITIAL_RESEARCH_VIEW_STATE, ...over }
}

function view(over: Partial<ResearchViewState>, props: Partial<{ lastUpdatedAt: string | null; now: Date }> = {}) {
  return render(
    <ResearchWorkspaceView
      state={state(over)}
      lastUpdatedAt={props.lastUpdatedAt ?? null}
      now={props.now}
      onAsk={vi.fn()}
      onAbort={vi.fn()}
    />,
  )
}

describe('ResearchWorkspaceView', () => {
  it('always exposes the labeled question input', () => {
    view({})
    expect(screen.getByLabelText(QUESTION_INPUT_LABEL)).toBeInTheDocument()
  })

  it('renders the search-scope banner with the corpus as-of date once search returns', () => {
    view({ status: 'searching', scope: SCOPE })
    const banner = screen.getByTestId('search-scope-banner')
    expect(banner).toBeInTheDocument()
    expect(screen.getByTestId('scope-as-of-date')).toHaveTextContent('2026-06-30')
  })

  it('renders the grounded answer with a clickable citation', () => {
    view({ status: 'answer', scope: SCOPE, answer: ANSWER })
    expect(screen.getByTestId('research-answer')).toBeInTheDocument()
    expect(screen.getByTestId('citation-link')).toHaveTextContent('Tex. Penal Code Sec. 6.01')
  })

  it('renders the coverage-gap notice with alternative resources instead of an answer', () => {
    view({ status: 'coverage-gap', scope: SCOPE, coverageGap: GAP })
    expect(screen.getByTestId('coverage-gap-notice')).toHaveTextContent('이 코퍼스에서 찾지 못함')
    expect(screen.getByText('Fastcase')).toBeInTheDocument()
    expect(screen.getByText('Casemaker')).toBeInTheDocument()
    expect(screen.queryByTestId('research-answer')).not.toBeInTheDocument()
  })

  it('warns when the corpus is older than 100 days', () => {
    const now = new Date('2026-07-08T00:00:00.000Z')
    const stale = new Date(now.getTime() - 150 * 24 * 60 * 60 * 1000).toISOString()
    view({ status: 'answer', answer: ANSWER }, { lastUpdatedAt: stale, now })
    const warning = screen.getByTestId('corpus-freshness-warning')
    expect(warning).toHaveTextContent('오래되었습니다')
    expect(warning).toHaveTextContent('150일')
  })

  it('does not warn for a fresh corpus', () => {
    const now = new Date('2026-07-08T00:00:00.000Z')
    const fresh = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString()
    view({ status: 'answer', answer: ANSWER }, { lastUpdatedAt: fresh, now })
    expect(screen.queryByTestId('corpus-freshness-warning')).not.toBeInTheDocument()
  })

  it('shows an abort control while generating', () => {
    view({ status: 'generating', prefillComplete: false })
    expect(screen.getByTestId('research-abort')).toBeInTheDocument()
  })
})
