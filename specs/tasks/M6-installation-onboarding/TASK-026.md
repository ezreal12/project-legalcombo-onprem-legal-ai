### TASK-026: 설치단계 코퍼스 다운로드(진행률 UI)

**Milestone:** M6 - 설치/온보딩
**Component:** 설치/온보딩, 데이터 수집 파이프라인
**Estimate:** M

**Goal:**
M2 데이터 파이프라인을 설치 흐름에 통합해, 설치 중 판례/법령 코퍼스를 다운로드하며 진행률과 예상 소요시간을 표시한다.

**Action Items:**
- [x] M2 파이프라인(TASK-007~011)을 설치 마법사 단계로 호출
- [x] 진행률 UI(다운로드 %, 예상 소요시간)
- [x] 다운로드 실패 시 재시도/이어받기, 실패 지속 시 명확한 오류 안내
- [x] 완료 시 마지막 갱신 타임스탬프를 로컬에 기록(추후 100일 최신성 경고의 기준값)
- [x] 접근성: 진행률/실패 상태 변화를 `aria-live` 영역으로 스크린리더에 안내

**Dependencies:**
- Blocked by: TASK-011, TASK-001
- Blocks: TASK-027

**Acceptance Criteria:**
- 설치 중 코퍼스 다운로드 진행률이 실시간으로 표시된다
- 네트워크 중단 후 재개 시 처음부터 다시 받지 않는다(이어받기 확인)
- 완료 후 M3 화면에서 실제 판례/법령 검색이 가능하다
- 다운로드 진행 중 상태 변화가 스크린리더에도 안내된다
- Typecheck passes

**Related Requirements:** PRD-OBD-REQ-003, PRD-RSCH-REQ-005
**Related Decisions:** DR-006, DR-008

**Status:** Complete
