/**
 * Korean UI copy + screen-reader announcement helpers for the research workspace
 * (TASK-016). Centralized so the wording is testable and never drifts between the
 * visible UI and the aria-live announcements.
 */

import type { ResearchStatus } from '../../../shared/rag/research'
import type { CorpusStaleness } from '../../../shared/corpus/freshnessConfig'

export const QUESTION_INPUT_LABEL = '법률 질문'
export const QUESTION_INPUT_PLACEHOLDER = '텍사스 법률에 대해 질문을 입력하세요'
export const ASK_BUTTON_LABEL = '질문하기'
export const ABORT_BUTTON_LABEL = '생성 중지'

export const SCOPE_BANNER_LABEL = '검색 범위'
export const SCOPE_JURISDICTION_LABEL = '관할'
export const SCOPE_COURTS_LABEL = '법원 심급'
export const SCOPE_ASOF_LABEL = '데이터 기준일'
export const SCOPE_ASOF_UNKNOWN = '알 수 없음'

export const CITATIONS_HEADING = '인용'
export const CITATION_PANEL_TITLE = '인용 원문'
export const CITATION_PANEL_CLOSE_LABEL = '닫기'
export const CITATION_HINT = '인용을 선택하면 로컬에 저장된 원문이 표시됩니다.'

export const COVERAGE_GAP_HEADING = '이 코퍼스에서 찾지 못함'
export const COVERAGE_GAP_ALT_HEADING = '다른 자료에서 확인해 보세요'

/** Prefix for the corpus-staleness warning; the concrete age/date is appended. */
export const FRESHNESS_WARNING_PREFIX = '코퍼스 데이터가 오래되었습니다'

/** Human-readable staleness warning line for a stale corpus. */
export function freshnessWarningMessage(staleness: CorpusStaleness): string {
  const age = staleness.ageDays === null ? '' : ` (${staleness.ageDays}일 경과)`
  return `${FRESHNESS_WARNING_PREFIX}${age}. 최신 자료를 다시 내려받는 것을 권장합니다.`
}

/**
 * Screen-reader announcement for the current research status. Drives a single
 * aria-live region so answer arrival, progress changes, and coverage-gap results
 * are announced automatically (PRD accessibility criteria).
 */
export function researchAnnouncement(status: ResearchStatus, prefillComplete: boolean): string {
  switch (status) {
    case 'idle':
      return ''
    case 'searching':
      return '코퍼스를 검색하는 중입니다.'
    case 'generating':
      return prefillComplete ? 'AI가 답변을 생성하는 중입니다.' : 'AI가 답변을 준비하는 중입니다.'
    case 'answer':
      return '답변이 도착했습니다.'
    case 'coverage-gap':
      return '이 코퍼스에서 답변을 찾지 못했습니다.'
    case 'error':
      return '답변 생성 중 오류가 발생했습니다.'
    default:
      return ''
  }
}
