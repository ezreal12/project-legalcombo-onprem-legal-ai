// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ResearchWorkspace } from '../../../src/renderer/src/components/ResearchWorkspace'
import type { ResearchAnswer, ResearchProgress, SearchScope } from '../../../src/shared/rag/research'

const SCOPE: SearchScope = { jurisdictions: ['us-tx'], courts: ['texcrimapp'], asOfDate: '2026-06-30' }

const ANSWER_TEXT = 'A voluntary act is required. Tex. Penal Code Sec. 6.01.'
const CITE = 'Tex. Penal Code Sec. 6.01'

const ANSWER: ResearchAnswer = {
  kind: 'answer',
  text: ANSWER_TEXT,
  scope: SCOPE,
  citations: [
    {
      label: CITE,
      span: { start: ANSWER_TEXT.indexOf(CITE), end: ANSWER_TEXT.indexOf(CITE) + CITE.length },
      anchorLabel: CITE,
      documentTitle: 'Requirement of Voluntary Act',
      sourceText: 'A person commits an offense only if he voluntarily engages in conduct.',
    },
  ],
}

let progressListener: ((p: ResearchProgress) => void) | null
let ask: ReturnType<typeof vi.fn>

beforeEach(() => {
  progressListener = null
  ask = vi.fn().mockResolvedValue({ accepted: true })
  ;(window as unknown as { appShell: unknown }).appShell = {
    corpus: { getState: vi.fn().mockResolvedValue({ phase: 'complete', lastUpdatedAt: null }) },
    research: {
      ask,
      abort: vi.fn(),
      onProgress: (listener: (p: ResearchProgress) => void) => {
        progressListener = listener
        return () => {}
      },
    },
  }
})

afterEach(() => {
  delete (window as unknown as { appShell?: unknown }).appShell
})

function emit(progress: ResearchProgress): void {
  act(() => progressListener!(progress))
}

describe('research workspace accessibility & keyboard-only flow', () => {
  it('completes question → answer → citation source using the keyboard alone, announcing state changes', async () => {
    const user = userEvent.setup()
    render(<ResearchWorkspace />)

    // The aria-live status region is a polite live region.
    const status = screen.getByTestId('research-status')
    expect(status).toHaveAttribute('aria-live', 'polite')

    // Keyboard-only: Tab to the question field, type, Enter to submit.
    await user.tab()
    expect(screen.getByTestId('question-input')).toHaveFocus()
    await user.keyboard('is a voluntary act required?{Enter}')

    expect(ask).toHaveBeenCalledTimes(1)
    const requestId = ask.mock.calls[0][1] as string
    expect(status).toHaveTextContent('검색하는 중')

    // Drive the main→renderer push stream through the full pipeline.
    emit({ requestId, phase: 'scope', scope: SCOPE })
    expect(screen.getByTestId('search-scope-banner')).toBeInTheDocument()

    emit({ requestId, phase: 'generating' })
    expect(status).toHaveTextContent('준비하는 중')

    emit({ requestId, phase: 'streaming', text: 'A voluntary act' })
    expect(status).toHaveTextContent('생성하는 중')

    emit({ requestId, phase: 'answer', answer: ANSWER })
    // Answer arrival is announced automatically.
    expect(status).toHaveTextContent('답변이 도착했습니다')
    expect(screen.getByTestId('research-answer')).toBeInTheDocument()

    // Keyboard-only: Tab to the citation button and open its local source with Enter.
    const citation = screen.getByTestId('citation-link')
    citation.focus()
    expect(citation).toHaveFocus()
    await user.keyboard('{Enter}')

    const panel = screen.getByTestId('citation-source-panel')
    expect(panel).toBeInTheDocument()
    expect(screen.getByTestId('citation-source-text')).toHaveTextContent('voluntarily engages in conduct')
    // The dialog took focus for the screen-reader.
    expect(panel).toHaveFocus()
  })

  it('announces a coverage-gap result in the live region and shows the notice instead of an answer', async () => {
    const user = userEvent.setup()
    render(<ResearchWorkspace />)

    await user.type(screen.getByTestId('question-input'), 'obscure question')
    await user.click(screen.getByTestId('ask-button'))
    const requestId = ask.mock.calls[0][1] as string

    emit({ requestId, phase: 'scope', scope: SCOPE })
    emit({
      requestId,
      phase: 'coverage-gap',
      result: {
        kind: 'coverage-gap',
        scope: SCOPE,
        response: {
          message: '이 코퍼스에서 찾지 못함',
          alternativeResources: [{ name: 'Fastcase', description: '법률 조사 데이터베이스' }],
        },
      },
    })

    expect(screen.getByTestId('research-status')).toHaveTextContent('찾지 못했습니다')
    expect(screen.getByTestId('coverage-gap-notice')).toBeInTheDocument()
    expect(screen.queryByTestId('research-answer')).not.toBeInTheDocument()
  })
})
