/**
 * Screen copy for the install-step hardware detection (TASK-024). Kept in one place so the
 * wizard shell (TASK-027) and this standalone step read identical wording.
 */

export const HARDWARE_STEP_TITLE = '하드웨어 사양 감지'

export const HARDWARE_STEP_DESCRIPTION =
  '설치 중 이 컴퓨터의 사양을 자동으로 확인하여 실행할 AI 모델을 결정합니다.'

export const HARDWARE_DETECTING_LABEL = '하드웨어를 확인하는 중입니다…'

export const AVAILABLE_RAM_FIELD_LABEL = '사용 가능 메모리'
export const TOTAL_RAM_FIELD_LABEL = '전체 메모리'
export const AVX2_FIELD_LABEL = 'CPU 명령어 (AVX2)'
export const MODEL_TIER_FIELD_LABEL = '선택된 모델'

/**
 * Screen copy for the install-step corpus download (TASK-026). Same single-source-of-truth
 * convention as the hardware step so the wizard shell (TASK-027) reuses identical wording.
 */
export const CORPUS_STEP_TITLE = '법률 데이터 다운로드'

export const CORPUS_STEP_DESCRIPTION =
  '설치 중 텍사스 판례와 법령 코퍼스를 내려받아 검색 색인을 만듭니다. 네트워크가 끊겨도 중단된 지점부터 이어받습니다.'

export const CORPUS_START_LABEL = '다운로드 시작'
export const CORPUS_RETRY_LABEL = '다시 시도'

export const CORPUS_PHASE_DOWNLOAD_LABEL = '판례 코퍼스 다운로드 중'
export const CORPUS_PHASE_INDEX_LABEL = '법령 수집 및 색인 생성 중'
export const CORPUS_PHASE_RECONCILE_LABEL = '무결성 검증 중'
export const CORPUS_COMPLETE_LABEL = '코퍼스 준비가 완료되었습니다.'
export const CORPUS_ERROR_PREFIX = '다운로드 실패'
