### TASK-011: 무결성 대사 파이프라인

**Milestone:** M2 - 데이터 수집 파이프라인
**Component:** 데이터 수집 파이프라인
**Estimate:** M

**Goal:**
로컬 미러가 공식 소스와 어긋나지 않는지 주기적으로 검증해, 파싱 오류가 "존재하지 않는 판례 인용"과 동일한 수준의 실패로 취급되지 않게 한다.

**Action Items:**
- [x] 판례: 법원별 건수 sanity check(직전 스냅샷 대비 급격한 감소/증가 감지)
- [x] 법령: 공식 사이트에서 표본 조문을 재요청해 로컬 파싱 결과와 diff
- [x] 불일치 발견 시 갱신을 자동 중단하고 기존(직전) 코퍼스를 유지, 사용자에게 갱신 실패를 고지하는 로직
- [x] 대사 결과 리포트(건수, 표본 diff 결과, 최종 판정)를 로컬에 저장 — 향후 감사/디버깅용

**Dependencies:**
- Blocked by: TASK-010
- Blocks: None(지속적 품질 게이트)

**Acceptance Criteria:**
- 의도적으로 손상된(일부 조문이 빠진) 테스트 스냅샷을 넣으면 대사 파이프라인이 이를 감지하고 갱신을 중단한다
- 정상 스냅샷은 대사를 통과하고 정상적으로 인덱스가 교체된다
- 갱신 실패 시 이전 코퍼스가 그대로 유지되어 서비스 중단이 없다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-RSCH-REQ-004(간접 — 코퍼스 정확성 전제조건)
**Related Decisions:** DR-006

**Status:** Complete
