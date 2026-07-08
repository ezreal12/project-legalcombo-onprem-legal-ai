### TASK-015: 인용 검증 레이어

**Milestone:** M3 - 핵심 리서치 Q&A
**Component:** RAG/검색 레이어(인용 검증)
**Estimate:** M

**Goal:**
LLM이 생성한 답변에 포함된 모든 인용이 로컬 코퍼스에 실재하는지 기계적으로 대조하고, 존재하지 않는 인용을 제거한다.

**Action Items:**
- [x] 답변 텍스트에서 인용(판례명·조번호) 패턴 파싱
- [x] 파싱된 인용을 로컬 코퍼스 인덱스(TASK-010)와 대조하는 존재검증 로직
- [x] 미존재 인용을 답변에서 제거하고 해당 부분을 재구성(또는 커버리지갭으로 강등)
- [x] TASK-012의 실제 LLM 답변 없이도 목업 답변 텍스트로 개발·테스트 가능하도록 인터페이스 설계(병렬개발용)

**Dependencies:**
- Blocked by: TASK-010 (TASK-012는 목업 답변으로 병렬 개발 가능)
- Blocks: TASK-016

**Acceptance Criteria:**
- 존재하지 않는 판례명을 포함한 테스트 답변에서 해당 인용이 확실히 제거된다
- 실재하는 인용은 제거되지 않는다(오탐 방지 회귀 테스트셋)
- 인용 검증에 추가 LLM 호출이 발생하지 않는다(단순 대조만)
- Typecheck passes / Tests pass

**Related Requirements:** PRD-RSCH-REQ-004
**Related Decisions:** DR-003

**Status:** Complete
