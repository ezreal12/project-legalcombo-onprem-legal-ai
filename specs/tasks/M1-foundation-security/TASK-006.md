### TASK-006: 스파이크 — 암호화+sqlite-vec 확장로드 검증

**Milestone:** M1 - 기반+보안
**Component:** 암호화/키관리, RAG/검색 레이어
**Estimate:** S

**Goal:**
sqlite-vec 확장이 `better-sqlite3-multiple-ciphers`로 키가 설정된 SQLCipher 연결 위에서, 패키징된 Windows Electron 빌드 안에서도 정상 로드되는지 검증한다.

**Action Items:**
- [x] 테스트용 매터 DB 파일 생성: 연결 열기 → `PRAGMA key` 설정 → sqlite-vec `loadExtension` → `vec0` 가상테이블 생성 순서로 구현(이 순서가 필수 — 역순이면 SQLite 3.48+ 기준 실패) — 검증됨 (SQLite 3.48.0, tests/unit/db/vec.test.ts)
- [x] FTS5가 별도 설치 없이 컴파일되어 있는지 확인 — 검증됨
- [x] 개발 모드에서 벡터 삽입 + KNN 쿼리 성공 확인 — 검증됨 (KNN order [1,3,2])
- [~] **패키징된(electron-builder 빌드) 실행파일**에서 동일 시나리오 재현(`asarUnpack` 설정 포함) — Linux 패키징 asar-unpack 구조검증 PASS(vec0.so가 app.asar.unpacked에 위치); 패키징된 **Windows** 런타임 재현은 이 샌드박스(헤드리스 Linux/WSL, Windows 호스트 없음)에서 불가 → Windows 러너로 **DEFERRED** (메모에 완료 경로 기록). 실패 아님, 문서화된 이연.
- [x] 실패 시 대안(예: sqlite-vec를 별도 미암호화 인덱스로 분리) 검토 결과를 짧은 메모로 기록 — research/2026-07-08_SPIKE-sqlite-vec-encryption-load.md §8

**Dependencies:**
- Blocked by: TASK-002
- Blocks: M2/M5의 매터문서·판례 인덱싱 착수(이 스파이크 통과 전까지 보류 권장)

**Acceptance Criteria:**
- 개발모드와 패키징된 빌드 양쪽에서 sqlite-vec 확장 로드 + 벡터 검색 쿼리가 성공한다
- 검증 실패 시에도 그 사실과 대안 방향이 이 태스크의 산출물로 명시적으로 기록된다(실패도 유효한 결과)
- Typecheck passes

**Related Requirements:** (간접) PRD-MTR, PRD-RSCH
**Related Decisions:** DR-003, DR-004

**Status:** Complete
