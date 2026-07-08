### TASK-024: 설치단계 하드웨어 사양 자동감지

**Milestone:** M6 - 설치/온보딩
**Component:** 설치/온보딩
**Estimate:** S

**Goal:**
설치 마법사 안에서 TASK-012의 하드웨어 감지 로직을 재사용해 사양별 모델 티어를 자동 결정한다.

**Action Items:**
- [x] TASK-012의 하드웨어 감지 유틸을 설치 마법사 단계로 노출
- [x] 감지 결과(가용 RAM, AVX2 여부)를 화면에 요약 표시
- [x] 감지 결과에 따라 TASK-025 패키징 산출물 중 어떤 모델 파일을 활성화할지 결정하는 인터페이스

**Dependencies:**
- Blocked by: TASK-012
- Blocks: TASK-027

**Acceptance Criteria:**
- 설치 마법사 실행 시 하드웨어 사양이 자동 감지되어 화면에 표시된다
- 감지 결과에 따라 올바른 모델 티어가 선택된다(상위/폴백 각각 테스트)
- Typecheck passes

**Related Requirements:** PRD-OBD-REQ-001, OQ-002
**Related Decisions:** DR-002, DR-008

**Status:** Complete
