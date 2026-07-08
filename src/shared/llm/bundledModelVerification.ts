// Pure verification of the bundled GGUF models for install-wizard step ② (TASK-027).
// Imports ONLY from within src/shared/** (no DOM, no Electron, no node:*), so it typechecks
// under BOTH tsconfig projects and is safe to import from the renderer without breaching the
// renderer-isolation invariant. The impure fs.statSync happens in the main-process IPC
// handler; this module only reasons about the plain-data presence facts it produces.

/** Presence + size of one on-disk model file, as gathered by the main process. */
export interface ModelFilePresence {
  readonly filename: string
  readonly present: boolean
  readonly sizeBytes: number
}

/** The two files an install must ship: the selected answer model and the embedding model. */
export interface ModelVerificationInput {
  readonly selected: ModelFilePresence
  readonly embedding: ModelFilePresence
}

/** Plain-data result crossing IPC to the renderer. */
export interface ModelVerificationResult {
  readonly selected: ModelFilePresence
  readonly embedding: ModelFilePresence
  /** True only when both files are present AND non-empty. */
  readonly ok: boolean
}

/** A file counts as usable only if it exists and has real content (guards truncated copies). */
function isUsable(file: ModelFilePresence): boolean {
  return file.present && file.sizeBytes > 0
}

export function verifyBundledModels(input: ModelVerificationInput): ModelVerificationResult {
  return {
    selected: input.selected,
    embedding: input.embedding,
    ok: isUsable(input.selected) && isUsable(input.embedding),
  }
}

/** Presentational view-model with Korean, jargon-free copy for the wizard step. */
export interface ModelVerificationView {
  readonly ok: boolean
  /** Headline shown to the user (success confirmation, or a short failure summary). */
  readonly message: string
  /** One plain-language line per missing/unusable model. Empty on success. */
  readonly missing: readonly string[]
}

const SUCCESS_MESSAGE = 'AI 모델이 정상적으로 설치되어 있습니다.'
const FAILURE_MESSAGE = '필요한 AI 모델이 준비되지 않았습니다. 아래 항목을 확인한 뒤 다시 시도해 주세요.'

// Capability-oriented, filename-free descriptions: a non-technical user is told WHICH ability
// is affected, never a raw .gguf name or filesystem path.
const SELECTED_MISSING = '질문에 답변하는 AI 모델이 설치되어 있지 않습니다.'
const EMBEDDING_MISSING = '문서를 검색하는 AI 모델이 설치되어 있지 않습니다.'

export function summarizeModelVerification(result: ModelVerificationResult): ModelVerificationView {
  if (result.ok) {
    return { ok: true, message: SUCCESS_MESSAGE, missing: [] }
  }
  const missing: string[] = []
  if (!isUsable(result.selected)) missing.push(SELECTED_MISSING)
  if (!isUsable(result.embedding)) missing.push(EMBEDDING_MISSING)
  return { ok: false, message: FAILURE_MESSAGE, missing }
}
