### TASK-013: 검색 오케스트레이터(하이브리드 검색)

**Milestone:** M3 - 핵심 리서치 Q&A
**Component:** RAG/검색 레이어
**Estimate:** L

**Goal:**
LanceDB 하이브리드(벡터+BM25) 검색을 실행하고, 부모-자식 확장과 정규화된 확신도 점수를 반환하는 검색 오케스트레이터를 구현한다.

**Action Items:**
- [x] LanceDB 하이브리드 검색 쿼리(`Index.fts()` 병용, 기본 `RRFReranker`) 연동
- [x] 부모-자식 확장: 매치된 작은 청크의 상위 섹션 전체를 컨텍스트로 확장하는 로직
- [x] 공통 `Retriever` 인터페이스(`{id, score, text, metadata}[]`)로 결과 정규화
- [x] 리랭커(bge-reranker) 통합 지점을 인터페이스로 마련하되 기본 비활성(§12 AR-001, 추후 A/B 테스트 대상)
- [x] 검색 범위 메타데이터(관할권·법원심급·데이터 기준일) 추출 — UI 배너용

**Dependencies:**
- Blocked by: TASK-010
- Blocks: TASK-014, TASK-015, TASK-016

**Acceptance Criteria:**
- "텍사스 형법 2.01조"류 질의에 정확한 청크가 상위권으로 반환된다
- 매치된 청크의 상위 섹션 전체가 확장 컨텍스트로 함께 반환된다
- 반환값에 검색범위(관할권/법원/기준일) 메타데이터가 포함된다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-RSCH-REQ-001~002
**Related Decisions:** DR-003

**Status:** Complete
