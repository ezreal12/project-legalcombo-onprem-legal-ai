### TASK-014: 커버리지갭 판정기

**Milestone:** M3 - 핵심 리서치 Q&A
**Component:** 커버리지갭 판정기
**Estimate:** S

**Goal:**
검색 결과의 확신도가 임계값 미달이면 추측 답변 대신 "이 코퍼스에서 찾지 못함"을 정직하게 응답한다.

**Action Items:**
- [x] 조정 가능한 확신도 임계값 설정값(하드코딩 금지), 보수적 기본값 적용
- [x] TASK-013의 정규화 점수 + TASK-015 인용검증 결과를 이중으로 판단하는 로직
- [x] 커버리지갭 응답 생성: "이 코퍼스에서 찾지 못함" + 대체 리소스(Fastcase/Casemaker) 안내
- [x] `coverage_gap=true` 플래그를 오케스트레이터가 감사로그(M4)에 전달할 수 있도록 이벤트/콜백 인터페이스 마련

**Dependencies:**
- Blocked by: TASK-013
- Blocks: TASK-016

**Acceptance Criteria:**
- 확신도 임계값 미만 질의에 대해 환각 답변이 생성되지 않고 커버리지갭 응답이 나온다
- 임계값이 코드 상수가 아닌 설정값으로 존재하며 재시작 없이 조정 가능하다
- 커버리지갭 응답에 대체 리소스 안내 문구가 포함된다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-GAP-REQ-001~003, OQ-003
**Related Decisions:** DR-007

**Status:** Complete
