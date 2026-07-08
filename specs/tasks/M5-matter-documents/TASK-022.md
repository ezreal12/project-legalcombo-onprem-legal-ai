### TASK-022: 매터 범위 질의 통합

**Milestone:** M5 - 매터 문서
**Component:** RAG/검색 레이어, App Shell(UI)
**Estimate:** M

**Goal:**
사용자가 매터를 선택해 그 매터 문서 범위로 질의할 수 있도록 검색 오케스트레이터와 UI를 확장한다.

**Action Items:**
- [x] TASK-013 검색 오케스트레이터가 매터 sqlite-vec 인덱스도 조회하도록 확장(매터 미선택 시 판례/법령만, 선택 시 해당 매터+판례/법령 결합) — `combinedRetriever`/`matterSourceRetriever` (rank-based RRF fusion). 실시간 답변 IPC 배선(오케스트레이터에 실제로 물려 질의하는 부분)은 TASK-016에서 이어감.
- [x] 매터 선택 UI(현재 어느 매터 컨텍스트로 질문 중인지 명확히 표시) — `MatterScopeSelector` + `useMatterScope`, `MatterWorkspace`에 마운트.
- [x] 매터문서 출처의 인용도 TASK-015 인용검증 레이어와 동일한 원칙 적용(단, 매터문서는 사용자 소유 자료이므로 "존재 검증"의 의미가 판례/법령과 다름 — 원문 위치앵커 검증으로 대체) — `verifyMatterCitations`/`buildMatterCitationRegistry`/`parseMatterCitations`.
- [x] 접근성: 매터 선택기가 키보드로 조작 가능, 현재 선택된 매터를 시각적 표시뿐 아니라 텍스트/`aria-label`로도 명시 — 네이티브 `<select>` + `aria-label` + `role="status"` 라이브 리전.

**Dependencies:**
- Blocked by: TASK-021, TASK-013
- Blocks: TASK-023

**Acceptance Criteria:**
- 매터를 선택하고 질문하면 해당 매터 문서에서 나온 근거가 답변에 포함된다
- 매터 미선택 상태에서는 판례/법령만 검색되고 매터문서는 검색되지 않는다
- 스크린리더 사용자가 현재 선택된 매터가 무엇인지 텍스트로 확인할 수 있다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-MTR-REQ-001~002, PRD-MTR-REQ-004
**Related Decisions:** DR-003

**Status:** Complete
