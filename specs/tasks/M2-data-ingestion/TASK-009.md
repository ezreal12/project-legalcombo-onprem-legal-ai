### TASK-009: 공통 청킹 + Contextual Retrieval 모듈

**Milestone:** M2 - 데이터 수집 파이프라인
**Component:** RAG/검색 레이어
**Estimate:** L

**Goal:**
판례·법령 공통 문서 포맷을 구조인식 방식으로 청킹하고, 각 청크에 문서 컨텍스트 요약을 prepend해 검색 실패율을 낮춘다.

**Action Items:**
- [x] 구조인식 청킹기: 판례는 논리단위(holding/reasoning) 경계, 법령은 조/항/호 경계로 분할, 문장 통째로 유지
- [x] 청크 메타데이터 부착: 관할권·법원·인용정보·조번호·시행일
- [x] Contextual Retrieval: 청크 임베딩 전 문서/섹션 수준 짧은 컨텍스트 요약을 prepend(대량코퍼스는 분기 1회 배치이므로 계산비용 허용)
- [x] 부모-자식 관계 저장(작은 청크로 검색하되 상위 섹션 전체를 답변 컨텍스트로 확장 가능하게)
- [x] TASK-007/008의 출력 포맷을 인터페이스로 먼저 합의 — mock 문서로 이 태스크를 병렬 개발 가능하게

**Dependencies:**
- Blocked by: TASK-007, TASK-008(실통합 시점), 인터페이스 합의 후 목업으로 병렬 개발 가능
- Blocks: TASK-010

**Acceptance Criteria:**
- 텍사스 형법 2장처럼 여러 조문이 있는 챕터를 청킹했을 때, 조문 경계에서 정확히 분할되고 조문 중간이 잘리지 않는다
- 청크마다 원본 문서로의 안정적 위치앵커(문자 오프셋 등)가 보존되어 인용 클릭 시 원문 표시가 가능하다
- 표본 청크 10개에서 Contextual Retrieval 요약이 실제로 원문서를 식별 가능한 내용을 담고 있음을 육안 확인
- Typecheck passes / Tests pass

**Related Requirements:** PRD-RSCH-REQ-002~004
**Related Decisions:** DR-003

**Status:** Complete
