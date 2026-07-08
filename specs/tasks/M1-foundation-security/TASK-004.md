### TASK-004: 디스클레이머 게이트

**Milestone:** M1 - 기반+보안
**Component:** App Shell (UI)
**Estimate:** S

**Goal:**
최초 실행 시 "법률자문 아님" 디스클레이머를 확인해야 진행할 수 있고, 이후 모든 답변 화면에 상시 노출되는 UI를 구현한다.

**Action Items:**
- [x] 최초실행 감지 로직(로컬 설정파일/플래그)
- [x] 디스클레이머 확인 모달/화면 컴포넌트 — 확인 전까지 다른 화면 라우팅 차단
- [x] 확인 상태를 로컬에 영속 저장(재실행 시 재요구 안 함)
- [x] 답변 표시용 공용 배너 컴포넌트(향후 M3 답변화면에서 재사용)
- [x] 접근성: 모달에 `role="dialog"`+`aria-modal="true"`, 포커스 트랩(Tab이 모달 밖으로 안 나감), 키보드만으로 확인 가능, 닫힌 후 포커스 원위치 복귀

**Dependencies:**
- Blocked by: TASK-001
- Blocks: None (M3 답변화면이 이 배너 컴포넌트를 재사용)

**Acceptance Criteria:**
- 확인 버튼을 누르기 전에는 다른 화면으로 진행할 수 없다
- 앱 재시작 시 디스클레이머가 다시 뜨지 않는다(1회성)
- 자격 검증·체크박스형 자기신고 등 신원확인 요소가 코드 어디에도 존재하지 않는다
- 마우스 없이 키보드(Tab/Enter/Esc)만으로 모달을 확인·통과할 수 있다
- 스크린리더가 모달 등장 시 이를 대화상자로 인식하고 내용을 읽어준다
- Typecheck passes

**Related Requirements:** PRD-DISC-REQ-001, PRD-DISC-REQ-002
**Related Decisions:** PRD §3.1 PRD-DISC

**Status:** Complete
