### TASK-018: Ed25519 서명 체크포인트

**Milestone:** M4 - 감사로그
**Component:** 감사로그
**Estimate:** S

**Goal:**
해시체인 head를 주기적으로 Ed25519로 서명해, 꼬리(최신 항목) 삭제 같은 부분 위변조도 탐지 가능하게 한다.

**Action Items:**
- [ ] 서명키를 TASK-002의 OS 자격증명 저장소(`safeStorage`)에 저장 — 신규 키 인프라 불필요
- [ ] 체크포인트 스키마(`seq`, `head_hash`, `signature`, `pubkey_id`, `created_utc`) 구현
- [ ] 앱 종료/내보내기 시점 및 주기적으로 체크포인트 생성
- [ ] 공개키를 앱 내부 및 모든 내보내기 파일에 동봉

**Dependencies:**
- Blocked by: TASK-017
- Blocks: TASK-019

**Acceptance Criteria:**
- 체크포인트 서명이 생성되고 공개키로 검증 가능하다
- 최신 항목 일부를 삭제해도 체인 검증만으로는 탐지 안 되지만, 체크포인트의 head_seq와 대조하면 탐지된다(꼬리삭제 시나리오 테스트)
- Typecheck passes / Tests pass

**Related Requirements:** PRD-AUD-REQ-004
**Related Decisions:** DR-005

**Status:** Not Started
