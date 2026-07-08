### TASK-002: 봉투암호화 코어(DEK/KEK + SQLCipher)

**Milestone:** M1 - 기반+보안
**Component:** 암호화/키관리
**Estimate:** L

**Goal:**
랜덤 DEK를 생성하고 OS 자격증명 저장소를 1번 KEK 슬롯으로 사용해 SQLCipher 기반 스토어를 암호화하는 코어 모듈을 구현한다.

**Action Items:**
- [x] `better-sqlite3-multiple-ciphers` 의존성 추가, Windows 네이티브 바이너리 빌드 확인
- [x] 랜덤 256비트 DEK 생성 유틸리티 작성
- [x] Electron `safeStorage`(동기 `encryptString`/`decryptString` 사용 — 고정된 Electron 33.3.1은 비동기 `encryptStringAsync`/`decryptStringAsync`를 제공하지 않아 해당 API가 존재하지 않음)로 KEK 슬롯1(OS 자격증명 저장소) wrap/unwrap 구현
- [x] envelope 구조 설계: DEK를 KEK로 wrap한 결과를 로컬 메타데이터 파일에 저장(어떤 슬롯이 wrap했는지 식별 가능하게)
- [x] SQLCipher DB 오픈 헬퍼: 싱글톤 연결, `PRAGMA key` 설정, WAL 모드, RAW 키 사용(반복 키파생 방지)
- [x] 감사로그용 SQLCipher DB 스키마 초기 마이그레이션(스토어만 생성 — 실제 기록 로직은 M4)

**Dependencies:**
- Blocked by: TASK-001
- Blocks: TASK-003, TASK-006

**Acceptance Criteria:**
- 앱 최초 실행 시 랜덤 DEK가 생성되고 OS 자격증명 저장소에 KEK로 wrap되어 저장된다
- 앱 재시작 후 추가 사용자 입력 없이 자동으로 DEK가 언랩되어 SQLCipher DB에 정상 접근된다
- 암호화된 테스트 레코드를 쓰고 다시 읽었을 때 원본과 일치한다
- SQLCipher 키 없이 DB 파일을 직접 열면 내용을 읽을 수 없다(암호화 확인)
- Typecheck passes / Tests pass

**Related Requirements:** PRD §2 Security, PRD-MTR-REQ-001(간접)
**Related Decisions:** DR-004

**변경 이력(2026-07-08):** 초기화 실패 시 fail-closed 처리 추가 — `bootstrap()`이 암호화 코어 초기화 실패(손상된 envelope, KEK 접근 불가, SQLCipher 키 오류 등)를 삼키지 않고 전파하도록 수정. `src/main/index.ts`가 이를 잡아 사용자에게 오류를 표시하고 `app.quit()`하며, 어떤 경우에도 미암호화 상태로 창을 띄우지 않음(보안 검증에서 발견된 fail-open 취약점 수정).

**Status:** Complete
