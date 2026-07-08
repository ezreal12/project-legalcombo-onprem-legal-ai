import { useState, type JSX } from 'react'
import type { ResearchAnswer, ResearchCitation } from '../../../shared/rag/research'
import { splitAnswerIntoSegments } from '../research/answerSegments'
import { CITATIONS_HEADING, CITATION_HINT } from '../research/text'
import { CitationSourcePanel } from './CitationSourcePanel'
import styles from './AnswerView.module.css'

export interface AnswerViewProps {
  readonly answer: ResearchAnswer
}

/**
 * Renders a grounded answer with every citation as an inline, keyboard-operable
 * <button>. Selecting a citation opens the {@link CitationSourcePanel}, which
 * shows the LOCAL source text with no network request. Because the answer text is
 * the citation-verified text and each parsed citation becomes a button, no factual
 * claim is left with an un-clickable citation (PRD-RSCH-REQ-002).
 */
export function AnswerView({ answer }: AnswerViewProps): JSX.Element {
  const [selected, setSelected] = useState<ResearchCitation | null>(null)
  const segments = splitAnswerIntoSegments(answer.text, answer.citations)

  return (
    <section className={styles.answer} aria-label="답변" data-testid="research-answer">
      <p className={styles.text}>
        {segments.map((segment, index) =>
          segment.citation ? (
            <button
              key={index}
              type="button"
              className={styles.citation}
              onClick={() => setSelected(segment.citation)}
              data-testid="citation-link"
            >
              {segment.text}
            </button>
          ) : (
            <span key={index}>{segment.text}</span>
          ),
        )}
      </p>

      {answer.citations.length > 0 && (
        <p className={styles.hint} data-testid="citation-hint">
          <span className={styles.citationsHeading}>{CITATIONS_HEADING}:</span> {CITATION_HINT}
        </p>
      )}

      {selected && <CitationSourcePanel citation={selected} onClose={() => setSelected(null)} />}
    </section>
  )
}
