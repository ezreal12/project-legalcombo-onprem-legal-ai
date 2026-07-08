### TASK-005: 로컬 오류로그 + 문제 신고하기

**Milestone:** M1 - 기반+보안
**Component:** 오류기록
**Estimate:** M

**Goal:**
완전 오프라인 환경에서도 디버깅 가능하도록, 질의/사건 내용을 절대 포함하지 않는 로컬 전용 구조화 오류 로그와 사용자 수동 신고 흐름을 구현한다.

**Action Items:**
- [x] 구조화 오류 로그 모듈(레벨·타임스탬프·스택트레이스·앱버전·OS버전·하드웨어티어 필드), 회전/용량 상한
- [x] 전역 예외 핸들러(메인+렌더러+utilityProcess)를 이 로그 모듈에 연결
- [x] 로그 필드를 명시적 화이트리스트 방식으로 강제 — 질의문·응답문·매터ID 등 민감필드가 절대 포함되지 않도록
- [x] "문제 신고하기" UI: 최근 로그를 zip으로 모아 파일탐색기로 열거나 이메일 첨부 안내
- [x] 자동 네트워크 전송 코드가 전혀 없음을 보장(코드 리뷰 체크리스트화)
- [x] 접근성: "문제 신고하기" 버튼이 키보드로 조작 가능, zip 생성 완료/실패가 화면에 명확히 안내됨(`aria-live`)

**Dependencies:**
- Blocked by: TASK-001
- Blocks: None

**Acceptance Criteria:**
- 의도적으로 예외를 발생시키면 로컬 로그 파일에 기록된다
- 로그 파일 내용에 테스트용 질의문자열이 포함되지 않는다(화이트리스트 테스트)
- "문제 신고하기" 클릭 시 로그모음 zip이 생성되고, 이 과정에서 네트워크 요청이 전혀 발생하지 않는다(네트워크 모니터링으로 확인)
- Typecheck passes / Tests pass

**Related Requirements:** PRD §2 Privacy
**Related Decisions:** DR-009

**Status:** Complete
