### TASK-020: 매터 CRUD + 매터별 sqlite-vec 저장소

**Milestone:** M5 - 매터 문서
**Component:** RAG/검색 레이어(매터), 암호화/키관리
**Estimate:** M

**Goal:**
매터(사건)를 생성·삭제할 수 있고, 매터마다 물리적으로 분리된 암호화 sqlite-vec DB 파일을 관리하는 기반을 구현한다.

**Action Items:**
- [x] 매터 생성 시 신규 sqlite-vec DB 파일 생성 — TASK-006에서 검증한 순서(연결→`PRAGMA key`→`loadExtension`→가상테이블 생성) 그대로 적용
- [x] LRU 캐시로 열린 매터 연결 관리(개수 상한, PBKDF2 반복 방지를 위해 연결 재사용)
- [x] 매터 삭제: 연결 종료 후 메인 파일+`-wal`/`-shm` 사이드카까지 완전 삭제
- [x] 삭제 시 감사로그 항목은 남는다는 안내를 UI에 노출(TASK-017과 연동)

**Dependencies:**
- Blocked by: TASK-006, TASK-002
- Blocks: TASK-021

**Acceptance Criteria:**
- 매터 생성 시 별도 파일이 만들어지고 정상 암호화된다
- 매터 삭제 시 관련 파일이 전부(WAL/SHM 포함) 즉시 삭제된다
- 다수 매터를 열고 닫아도 파일핸들이 상한 없이 누적되지 않는다(LRU 동작 확인)
- Typecheck passes / Tests pass

**Related Requirements:** PRD-MTR-REQ-003
**Related Decisions:** DR-003, DR-004

**Status:** Complete
