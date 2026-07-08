// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AnswerView } from '../../../src/renderer/src/components/AnswerView'
import type { ResearchAnswer, ResearchCitation } from '../../../src/shared/rag/research'

function citation(label: string, start: number, over: Partial<ResearchCitation> = {}): ResearchCitation {
  return {
    label,
    span: { start, end: start + label.length },
    anchorLabel: label,
    documentTitle: 'Requirement of Voluntary Act',
    sourceText: 'A person commits an offense only if he voluntarily engages in conduct.',
    ...over,
  }
}

const TEXT = 'A voluntary act is required. Tex. Penal Code Sec. 6.01. It also applies to Brooks v. State.'

function answer(): ResearchAnswer {
  return {
    kind: 'answer',
    text: TEXT,
    scope: { jurisdictions: ['us-tx'], courts: ['texcrimapp'], asOfDate: '2026-06-30' },
    citations: [
      citation('Tex. Penal Code Sec. 6.01', TEXT.indexOf('Tex.')),
      citation('Brooks v. State', TEXT.indexOf('Brooks v. State'), {
        anchorLabel: 'Brooks v. State, 607 S.W.3d 790',
        sourceText: 'The court held the act must be voluntary.',
        sourceUrl: 'https://example.gov/brooks',
      }),
    ],
  }
}

describe('AnswerView', () => {
  it('renders every citation as a keyboard-operable button (no un-clickable citation)', () => {
    render(<AnswerView answer={answer()} />)
    const links = screen.getAllByTestId('citation-link')
    expect(links).toHaveLength(2)
    for (const link of links) expect(link.tagName).toBe('BUTTON')
    expect(screen.getByText(/A voluntary act is required/)).toBeInTheDocument()
  })

  it('opens the local source panel on click and shows the verbatim source text', async () => {
    const user = userEvent.setup()
    render(<AnswerView answer={answer()} />)

    await user.click(screen.getAllByTestId('citation-link')[0])

    const panel = screen.getByTestId('citation-source-panel')
    expect(panel).toBeInTheDocument()
    expect(screen.getByTestId('citation-source-text')).toHaveTextContent('voluntarily engages in conduct')
  })

  describe('citation click makes ZERO network / IPC request (PRD-RSCH-REQ-003)', () => {
    let fetchSpy: ReturnType<typeof vi.fn>
    let researchAsk: ReturnType<typeof vi.fn>

    beforeEach(() => {
      fetchSpy = vi.fn()
      ;(globalThis as unknown as { fetch: unknown }).fetch = fetchSpy
      researchAsk = vi.fn()
      ;(window as unknown as { appShell: unknown }).appShell = {
        research: { ask: researchAsk, abort: vi.fn(), onProgress: vi.fn(() => () => {}) },
      }
    })

    afterEach(() => {
      Reflect.deleteProperty(globalThis, 'fetch')
      delete (window as unknown as { appShell?: unknown }).appShell
    })

    it('shows local source text via the keyboard alone without any fetch or IPC', async () => {
      const user = userEvent.setup()
      render(<AnswerView answer={answer()} />)

      // Tab to the first citation button and activate it with the keyboard.
      await user.tab()
      expect(screen.getAllByTestId('citation-link')[0]).toHaveFocus()
      await user.keyboard('{Enter}')

      expect(screen.getByTestId('citation-source-text')).toBeInTheDocument()
      expect(fetchSpy).not.toHaveBeenCalled()
      expect(researchAsk).not.toHaveBeenCalled()
    })
  })

  it('closes the source panel on Escape', async () => {
    const user = userEvent.setup()
    render(<AnswerView answer={answer()} />)

    await user.click(screen.getAllByTestId('citation-link')[0])
    expect(screen.getByTestId('citation-source-panel')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByTestId('citation-source-panel')).not.toBeInTheDocument()
  })

  it('shows the source URL as reference text only (never as a fetchable link)', async () => {
    const user = userEvent.setup()
    render(<AnswerView answer={answer()} />)

    await user.click(screen.getAllByTestId('citation-link')[1])
    const url = screen.getByTestId('citation-source-url')
    expect(url).toHaveTextContent('https://example.gov/brooks')
    expect(url.querySelector('a')).toBeNull()
  })
})
