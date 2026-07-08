### TASK-017: 감사로그 기록 모듈

**Milestone:** M4 - 감사로그
**Component:** 감사로그
**Estimate:** M

**Goal:**
모든 질의를 append-only + 해시체인 형태로 기록하는 감사로그 모듈을 구현하고, TASK-016의 스텁 콜백을 실제 구현으로 교체한다.

**Action Items:**
- [ ] SQLite `BEFORE UPDATE/DELETE` 트리거로 `RAISE ABORT` — 우발적 수정/삭제 차단
- [ ] 스키마 구현(`entry_id`, `user_id`, `matter_id`, `timestamp`, `query_text`, `retrieved_sources`, `response_text`, `coverage_gap`, `prev_hash`, `entry_hash`)
- [ ] 항목별 SHA-256 해시체인(`entry_hash = SHA-256(canonical(fields) || prev_hash)`), 고정 필드순서/인코딩으로 정규화
- [ ] TASK-016의 로깅 스텁을 이 모듈 호출로 교체
- [ ] 매터 삭제(M5) 시에도 감사로그 항목은 삭제되지 않음을 보장하는 참조 무결성 설계

**Dependencies:**
- Blocked by: TASK-002, TASK-016
- Blocks: TASK-018, TASK-019

**Acceptance Criteria:**
- 질의 처리마다 불변 로그 항목이 추가된다
- UPDATE/DELETE 시도가 코드 레벨에서 차단된다(트리거 검증 테스트)
- 항목 중간 하나를 조작하면 해시체인 검증이 실패한다(위변조 탐지 확인)
- Typecheck passes / Tests pass

**Related Requirements:** PRD-AUD-REQ-001, PRD-AUD-REQ-002, PRD-GAP-REQ-002
**Related Decisions:** DR-005

**Status:** Not Started
