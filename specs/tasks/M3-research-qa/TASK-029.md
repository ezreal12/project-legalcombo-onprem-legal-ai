### TASK-029: 텍사스 법률질의 QA 테스트셋 구축 + 임계값 캘리브레이션

**Milestone:** M3 - 핵심 리서치 Q&A
**Component:** 커버리지갭 판정기, RAG/검색 레이어
**Estimate:** M

**Goal:**
레이블링된 텍사스 법률질의 QA 테스트셋을 구축해, 확신도 임계값(TASK-014)을 실측 근거로 캘리브레이션하고 인용 환각률을 정량 측정한다.

**Action Items:**
- [x] 텍사스 법률 질의 샘플 수집(코퍼스 범위 내 답변 가능 질의 + 의도적 코퍼스 밖 질의 혼합)
- [x] 각 질의에 정답 인용/기대되는 coverage_gap 여부를 레이블링
- [x] 이 테스트셋으로 TASK-014의 확신도 임계값을 실측 조정(하드코딩된 감이 아닌 실측 기반 확정)
- [x] 인용 환각률(TASK-015 통과 후에도 남는 오류) 측정 및 기록
- [x] 결과를 아키텍처 §12 OQ-003(수치) 문서에 반영

**Dependencies:**
- Blocked by: TASK-014, TASK-015
- Blocks: None(품질 게이트, 지속 확장 가능)

**Acceptance Criteria:**
- 코퍼스에 없는 문서를 인용하는 사례가 이 QA 테스트셋에서 0건이다(PRD-RSCH 수용기준)
- 확신도 임계값 미만인 질의에 대해 환각 답변이 생성되지 않는다(PRD-GAP 수용기준)
- 캘리브레이션된 최종 임계값 수치와 근거가 문서로 남는다
- Tests pass

**Related Requirements:** PRD-GAP-REQ-001, PRD-RSCH 수용기준("코퍼스에 없는 문서 인용 0건")
**Related Decisions:** DR-007

**Status:** Complete
