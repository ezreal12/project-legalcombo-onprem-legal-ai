### TASK-021: 문서 업로드+파싱+libsodium 암호화

**Milestone:** M5 - 매터 문서
**Component:** RAG/검색 레이어(매터), 암호화/키관리
**Estimate:** M

**Goal:**
사용자가 매터에 PDF/DOCX 문서를 업로드하면 로컬에서만 파싱·암호화·인덱싱된다.

**Action Items:**
- [x] PDF/DOCX 업로드 UI, 로컬 파싱(레이아웃인식 추출)
- [x] libsodium `crypto_secretstream`으로 원본 blob 암호화(TASK-002의 DEK 재사용 — 신규 키 불필요)
- [x] 단순 청킹(TASK-009 유틸 재사용, 매터문서는 구조인식 불요·소량이라 단순화)
- [x] 해당 매터의 sqlite-vec DB 파일에만 인덱싱
- [x] 접근성: 드래그앤드롭 외에 키보드로 접근 가능한 파일선택 버튼 병행 제공, 업로드 진행/완료/실패 상태를 `aria-live`로 안내

**Dependencies:**
- Blocked by: TASK-020
- Blocks: TASK-022

**Acceptance Criteria:**
- 업로드된 문서가 로컬 파일로만 처리되고 업로드 중 외부 네트워크 전송이 0건이다(모니터링으로 확인)
- 원본 blob이 암호화된 상태로 저장되고, 키 없이 열면 읽을 수 없다
- 업로드한 문서가 해당 매터의 인덱스에서 검색된다
- 마우스 없이 키보드만으로 파일을 선택해 업로드를 완료할 수 있다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-MTR-REQ-001
**Related Decisions:** DR-003, DR-004

**Status:** Complete
