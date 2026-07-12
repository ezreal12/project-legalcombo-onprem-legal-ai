// Single source of truth for the audit-export "복기·참고용" positioning wording
// and the plain-language re-verification instructions (M4 / TASK-019, DR-005).
//
// DR-005 / PRD §3.5 mandate: this feature is positioned as "복기·참고용"
// (recall/reference only), NEVER as courtroom-grade legal evidence — the
// banned wording is enforced by tests/unit/audit/auditPositioningCompliance.test.ts,
// which is deliberately not quoted verbatim here so this very file doesn't
// trip its own scan. Centralizing the wording here (instead of duplicating it
// in the in-app notice, the CSV/PDF builders, and the export bundle's
// plain-text guide) makes that guarantee a single edit instead of four.
export const AUDIT_POSITIONING_NOTICE =
  '이 감사로그는 답변 과정을 복기·참고하기 위한 기록입니다. 법정 제출이나 그 밖의 공식적인 용도로 사용할 목적으로 만들어지지 않았습니다.'

/**
 * Appended to the export bundle's guide text (`검증안내.txt`, and the PDF
 * ledger's own "검증 안내" section) whenever `searchAuditLog` truncated the
 * result set to its row cap (TASK-019 perf — see
 * `MAX_AUDIT_SEARCH_RESULTS`'s doc comment). A capped export must never
 * silently look complete; this line makes the omission visible in the
 * exported artifact itself, not just in the in-app UI.
 */
export function buildAuditTruncationNotice(maxResults: number): string {
  return `참고: 검색 결과가 많아 최근 ${maxResults}건까지만 이 내보내기에 포함되었습니다. 이전 기록을 보려면 매터 또는 기간을 좁혀 다시 검색·내보내기 하세요.`
}

export interface AuditVerificationGuideParams {
  readonly pubkeyId: string
  readonly checkpointSeq: number
}

/**
 * Plain-language, offline-readable instructions for recomputing the hash
 * chain and verifying the Ed25519 signature from the exported bundle,
 * documenting the EXACT canonical field order `canonicalizeAuditFields`
 * already uses (`src/main/audit/canonicalize.ts`) so a third party can
 * reproduce it without reading this codebase.
 */
export function buildAuditVerificationGuideText(params: AuditVerificationGuideParams): string {
  return `감사로그 내보내기 검증 안내
====================================

${AUDIT_POSITIONING_NOTICE}

이 묶음(zip)에는 다음 파일이 들어 있습니다.
  - audit-log-entries.json : 각 행의 원본 데이터(해시체인 포함)
  - checkpoint.json        : 체크포인트 서명 (seq=${params.checkpointSeq})
  - public-key.pem         : 서명 검증용 공개키 (pubkeyId=${params.pubkeyId})

1) 해시체인 재계산
   각 행에 대해 아래 순서의 JSON 배열을 만들고 SHA-256으로 해시하세요.
     [userId, matterId, timestamp, queryText, JSON.stringify(retrievedSources), responseText, coverageGap]
   그 결과에 이전 행의 entryHash(첫 행은 제네시스 해시)를 이어붙여 다시 SHA-256 하면
   해당 행의 entryHash와 일치해야 합니다.

2) 체크포인트 서명 검증
   [seq, headHash, pubkeyId, createdUtc] 순서의 JSON 배열을 만들고,
   public-key.pem으로 checkpoint.json의 signature(Ed25519, base64)를 검증하세요.

3) 위 두 단계가 모두 일치하면 내보낸 시점 이후 로그가 변경되지 않았음을
   확인할 수 있습니다. 일치하지 않으면 파일이 변경되었거나 손상된 것입니다.
`
}
