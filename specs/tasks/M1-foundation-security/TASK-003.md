### TASK-003: 복구코드 발급 흐름

**Milestone:** M1 - 기반+보안
**Component:** 암호화/키관리
**Estimate:** S

**Goal:**
설치 완료 시점에 고엔트로피 복구코드를 1회성으로 생성해 사용자에게 표시하고, 이를 2번째 KEK 슬롯으로 등록하는 흐름을 구현한다.

**Action Items:**
- [x] 고엔트로피 복구코드 생성(예: 24자 base32, 사람이 옮겨적기 쉬운 그룹 구분)
- [x] 이 코드로부터 KEK2 파생, DEK를 KEK2로 wrap해 슬롯2로 저장
- [x] 복구코드 표시 화면: 1회만 노출, 평문 영구저장 안 함, "인쇄하거나 안전한 곳에 보관하세요" 안내
- [x] 복구코드 재입력 화면 — OS 자격증명 저장소가 소실된 시나리오에서 이 코드만으로 DEK 언랩 가능한지 흐름 구현
- [x] 접근성: 복구코드 표시/입력 화면이 키보드만으로 도달·조작 가능, 오류 메시지가 `aria-live`로 스크린리더에 즉시 안내됨

**Dependencies:**
- Blocked by: TASK-002
- Blocks: None

**Acceptance Criteria:**
- 복구코드는 화면 표시 후 앱 어디에도(로그 포함) 평문으로 영구 저장되지 않는다
- OS 자격증명 저장소 슬롯을 인위적으로 지운 상태에서, 복구코드만 입력해 DEK를 성공적으로 언랩할 수 있다
- 잘못된 복구코드 입력 시 명확한 오류 메시지가 표시된다
- Typecheck passes / Tests pass

**Related Requirements:** PRD §2 Security
**Related Decisions:** DR-004

**Status:** Complete
