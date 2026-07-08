### TASK-019: 감사로그 검색+내보내기 UI

**Milestone:** M4 - 감사로그
**Component:** 감사로그(UI)
**Estimate:** M

**Goal:**
사용자가 매터/기간으로 감사로그를 검색하고, 무결성 검증 가능한 형태로 PDF/CSV 내보내기를 할 수 있게 한다.

**Action Items:**
- [ ] 매터/기간 필터 검색 UI
- [ ] `coverage_gap` 필터 추가(PRD-GAP-REQ-002 — 커버리지갭 이벤트만 걸러볼 수 있어야 함)
- [ ] PDF/CSV 내보내기: 로그행 + 해시체인 + Ed25519 서명 + 공개키 + 평문 검증안내서(수신자가 재검증 가능하도록) 동봉
- [ ] "복기·참고용" 포지셔닝 문구 적용(법적 증거 표현 사용 금지 — DR-005 준수 확인)
- [ ] 접근성: 필터 입력에 명시적 라벨, 검색결과/빈결과 상태를 `aria-live`로 안내, 내보내기 버튼이 키보드로 조작 가능

**Dependencies:**
- Blocked by: TASK-017, TASK-018
- Blocks: None

**Acceptance Criteria:**
- 매터/기간으로 필터링한 검색 결과가 정확히 반환된다
- `coverage_gap=true`인 항목만 필터링해서 조회할 수 있다
- 내보낸 PDF/CSV의 위변조 여부를 사후에(별도 도구로) 검증할 수 있다
- UI/문구 어디에도 "법적 증거", "증빙자료" 등의 표현이 없다
- 필터 입력·내보내기 버튼이 키보드만으로 조작 가능하고, 검색결과 개수 변화가 스크린리더에 안내된다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-AUD-REQ-003, PRD-AUD-REQ-004, PRD-GAP-REQ-002
**Related Decisions:** DR-005

**Status:** Not Started
