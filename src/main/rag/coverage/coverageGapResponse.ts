// Builds the honest coverage-gap response shown instead of a guessed answer
// (PRD-GAP-REQ-001/003, DR-007). Fixed template — no tunable numeric constants
// live here; the only tunable knob is the threshold in `coverageGapConfig`.

import type {
  AlternativeResource,
  CoverageGapResponse,
} from '../../../shared/rag/coverageGap'

/** The literal honesty phrase the acceptance criteria require in the message. */
const NOT_FOUND_PHRASE = '이 코퍼스에서 찾지 못함'

const COVERAGE_GAP_MESSAGE =
  `${NOT_FOUND_PHRASE}. ` +
  '이 로컬 코퍼스에서 신뢰할 수 있는 근거를 찾지 못했습니다. ' +
  '추측성 답변 대신, 아래 외부 리서치 리소스에서 직접 확인하시기 바랍니다.'

/** Alternative research destinations surfaced when the local corpus falls short. */
const ALTERNATIVE_RESOURCES: readonly AlternativeResource[] = [
  {
    name: 'Fastcase',
    description: '변호사협회 회원에게 제공되는 법률 리서치 데이터베이스 — 판례 및 법령 전문 검색.',
  },
  {
    name: 'Casemaker',
    description: '주 변호사협회 제휴 법률 리서치 서비스 — 관할 판례와 법령을 폭넓게 제공.',
  },
]

/**
 * Build the coverage-gap response. Returns fresh copies each call so callers can
 * never mutate the shared template.
 */
export function buildCoverageGapResponse(): CoverageGapResponse {
  return {
    message: COVERAGE_GAP_MESSAGE,
    alternativeResources: ALTERNATIVE_RESOURCES.map((resource) => ({ ...resource })),
  }
}
