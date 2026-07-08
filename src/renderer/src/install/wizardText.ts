/**
 * Copy for the DR-008 install wizard shell and its two new steps (TASK-027). Kept in one place
 * — the same single-source-of-truth convention as install/text.ts — so the shell, the step
 * views and the e2e assertions all read identical wording. All copy is plain, jargon-free
 * Korean, reflecting that the target user has no IT staff.
 */

// --- Shell ---------------------------------------------------------------------------------

export const WIZARD_TITLE = 'LegalCombo 설치'

/**
 * PRD-OBD-REQ-002: a purely INFORMATIONAL scope notice (role="note"), never a gate. It tells
 * the user what this release covers; it must not block progress or require acknowledgement.
 */
export const WIZARD_SCOPE_NOTICE = '이번 릴리스는 텍사스 판례와 법령만 포함합니다.'

export const WIZARD_BACK_LABEL = '이전'
export const WIZARD_NEXT_LABEL = '다음'

/** "단계 2/6" style progress label. */
export function wizardProgressLabel(index: number, total: number): string {
  return `단계 ${index + 1}/${total}`
}

/** Short human title per step, used by the progress indicator and as the focus target heading. */
export const WIZARD_STEP_TITLES = {
  hardware: '사양 확인',
  model: 'AI 모델 확인',
  corpus: '법률 데이터 준비',
  disclaimer: '이용 안내 동의',
  recovery: '복구 코드 발급',
  offline: '설치 완료',
} as const

// --- Step ②: bundled-model verification ----------------------------------------------------

export const MODEL_STEP_TITLE = 'AI 모델 확인'

export const MODEL_STEP_DESCRIPTION =
  '이 컴퓨터에 맞는 AI 모델이 설치 파일에 포함되어 있는지 확인합니다. 인터넷 연결 없이 진행됩니다.'

export const MODEL_VERIFYING_LABEL = 'AI 모델을 확인하는 중입니다…'
export const MODEL_RETRY_LABEL = '다시 확인'

// --- Step ⑥: offline-ready confirmation ----------------------------------------------------

export const OFFLINE_STEP_TITLE = '설치가 완료되었습니다'

export const OFFLINE_STEP_DESCRIPTION =
  '이제 인터넷 연결 없이도 LegalCombo를 사용할 수 있습니다. 아래 항목이 모두 준비되었습니다.'

export const OFFLINE_FACT_MODEL = 'AI 모델이 컴퓨터에 설치되어 있습니다.'
export const OFFLINE_FACT_CORPUS = '텍사스 판례와 법령 데이터가 준비되었습니다.'
export const OFFLINE_FACT_RECOVERY = '복구 코드를 안전한 곳에 보관했습니다.'

export const OFFLINE_FINISH_LABEL = '시작하기'
