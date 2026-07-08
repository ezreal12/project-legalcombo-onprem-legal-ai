import { useEffect, useRef, type JSX, type KeyboardEvent } from 'react'
import type { ResearchCitation } from '../../../shared/rag/research'
import { CITATION_PANEL_TITLE, CITATION_PANEL_CLOSE_LABEL } from '../research/text'
import styles from './CitationSourcePanel.module.css'

export interface CitationSourcePanelProps {
  readonly citation: ResearchCitation
  readonly onClose: () => void
}

/**
 * Shows the LOCAL verbatim source text for a clicked citation. `citation.sourceText`
 * is carried in-memory from the retrieved hit, so opening this panel makes ZERO
 * network/IPC request (PRD-RSCH-REQ-003) — the source URL, when present, is shown
 * as plain reference text and is never fetched or linked.
 *
 * Accessibility: a labeled dialog that takes focus on open and closes on Escape,
 * with a keyboard-operable close button.
 */
export function CitationSourcePanel({ citation, onClose }: CitationSourcePanelProps): JSX.Element {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    }
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={CITATION_PANEL_TITLE}
      tabIndex={-1}
      className={styles.panel}
      onKeyDown={handleKeyDown}
      data-testid="citation-source-panel"
    >
      <div className={styles.header}>
        <h3 className={styles.anchor}>{citation.anchorLabel}</h3>
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          data-testid="citation-close"
        >
          {CITATION_PANEL_CLOSE_LABEL}
        </button>
      </div>
      <p className={styles.docTitle}>{citation.documentTitle}</p>
      <blockquote className={styles.sourceText} data-testid="citation-source-text">
        {citation.sourceText}
      </blockquote>
      {citation.sourceUrl !== undefined && (
        <p className={styles.sourceUrl} data-testid="citation-source-url">
          {citation.sourceUrl}
        </p>
      )}
    </div>
  )
}
