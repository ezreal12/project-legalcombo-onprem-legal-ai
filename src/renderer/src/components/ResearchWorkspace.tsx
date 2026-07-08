import type { JSX } from 'react'
import { useResearch } from '../hooks/useResearch'
import type { ResearchViewState } from '../../../shared/rag/researchState'
import { QuestionInput } from './QuestionInput'
import { SearchScopeBanner } from './SearchScopeBanner'
import { CorpusFreshnessWarning } from './CorpusFreshnessWarning'
import { ResearchProgress } from './ResearchProgress'
import { AnswerView } from './AnswerView'
import { CoverageGapNotice } from './CoverageGapNotice'
import styles from './ResearchWorkspace.module.css'

/**
 * The M3 hero workflow (TASK-016): question in → search-scope banner → streamed
 * answer with clickable local-source citations, or an honest coverage-gap notice.
 * The entire LLM/RAG pipeline runs in the main process behind `useResearch`; this
 * component only sends the question and renders the streamed result — preserving
 * the renderer-isolation invariant.
 */
export function ResearchWorkspace(): JSX.Element {
  const { state, lastUpdatedAt, ask, abort } = useResearch()
  return (
    <ResearchWorkspaceView state={state} lastUpdatedAt={lastUpdatedAt} onAsk={ask} onAbort={abort} />
  )
}

export interface ResearchWorkspaceViewProps {
  readonly state: ResearchViewState
  readonly lastUpdatedAt: string | null
  readonly onAsk: (question: string) => void
  readonly onAbort: () => void
  /** Injectable clock for the freshness warning in tests. */
  readonly now?: Date
}

/** Pure render of the workspace for a given state — no IPC, unit-testable in isolation. */
export function ResearchWorkspaceView({
  state,
  lastUpdatedAt,
  onAsk,
  onAbort,
  now,
}: ResearchWorkspaceViewProps): JSX.Element {
  const busy = state.status === 'searching' || state.status === 'generating'

  return (
    <section className={styles.workspace} aria-labelledby="research-title" data-testid="research-workspace">
      <h2 id="research-title" className={styles.title}>
        법률 리서치
      </h2>

      <CorpusFreshnessWarning lastUpdatedAt={lastUpdatedAt} now={now} />

      <QuestionInput onAsk={onAsk} busy={busy} />

      {state.scope && <SearchScopeBanner scope={state.scope} />}

      <ResearchProgress
        status={state.status}
        prefillComplete={state.prefillComplete}
        streamingText={state.streamingText}
        onAbort={onAbort}
      />

      {state.status === 'answer' && state.answer && <AnswerView answer={state.answer} />}

      {state.status === 'coverage-gap' && state.coverageGap && (
        <CoverageGapNotice result={state.coverageGap} />
      )}

      {state.status === 'error' && (
        <p className={styles.error} role="alert" data-testid="research-error">
          {state.error}
        </p>
      )}
    </section>
  )
}
