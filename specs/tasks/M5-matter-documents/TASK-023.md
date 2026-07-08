### TASK-023: 매터 격리 검증 테스트

**Milestone:** M5 - 매터 문서
**Component:** RAG/검색 레이어
**Estimate:** S

**Goal:**
매터 A의 문서가 매터 B의 검색 결과에 절대 노출되지 않음을 자동화 테스트로 못박는다.

**Action Items:**
- [ ] 매터 A/B 각각 문서 업로드 후, B 컨텍스트 질의에서 A 문서가 전혀 반환되지 않는지 검증하는 회귀 테스트 작성
- [ ] 파일시스템 레벨에서도 매터 간 파일 경로가 교차하지 않는지 확인
- [ ] 이 테스트를 CI에 상시 포함(향후 리팩터링 시 격리 회귀 방지)

**Dependencies:**
- Blocked by: TASK-022
- Blocks: None

**Acceptance Criteria:**
- 매터 A 문서가 매터 B의 검색 결과에 나타나는 사례가 테스트에서 0건이다
- 이 테스트가 CI 파이프라인에서 상시 실행된다
- Tests pass

**Related Requirements:** PRD-MTR-REQ-002(수용기준: "매터 A 문서가 매터 B 검색결과에 절대 나타나지 않는다")
**Related Decisions:** DR-003

**Status:** Not Started
