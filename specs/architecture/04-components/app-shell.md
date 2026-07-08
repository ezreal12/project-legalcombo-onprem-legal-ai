### 4.1 App Shell (Electron)
**Responsibility:** 데스크톱 UI 렌더링, 프로세스 생명주기 관리(LLM 사이드카 포함), OS 자격증명 저장소 접근.
**Technology:** Electron + `node-llama-cpp`, `electron-builder`/Inno Setup 패키징, `safeStorage` API(OS 키체인 접근 — Windows DPAPI, macOS Keychain 양쪽 대응).
**Interfaces:** 내부 IPC로 질의응답 오케스트레이터·감사로그·암호화 모듈과 통신. 외부 노출 API 없음(단일 프로세스 데스크톱 앱).
**Key Design Notes:** v1은 Windows 전용 설치파일만 배포하되, `safeStorage`처럼 OS-공통 API만 사용해 향후 macOS 빌드 추가 시 코드 재작성 없이 패키징만 추가되도록 설계.

**UI 표시 요구사항의 소속(구조 결정, 별도 컴포넌트 불필요):** 아래는 전부 렌더러 프로세스가 오케스트레이터/데이터파이프라인이 이미 반환하는 값을 그대로 표시하는 수준이라, 별도 백엔드 컴포넌트 없이 App Shell 렌더러 책임으로 둔다 — 상세 UX/문구 설계는 `/groundwork:ux-design`으로 이월:
- PRD-DISC-REQ-002(답변마다 디스클레이머 상시표시), PRD-RSCH-REQ-001(검색범위 배너), PRD-RSCH-REQ-005(코퍼스 최신성 경고 — §4.6 데이터 파이프라인의 마지막 성공 갱신 타임스탬프를 그대로 표시), PRD-GAP-REQ-003(대체 리소스 안내 — 정적 문구, 백엔드 로직 불필요).
- PRD-DISC-REQ-002는 TASK-004에서 구현한 재사용 가능한 `DisclaimerBanner` 컴포넌트(`src/renderer/src/components/DisclaimerBanner.tsx`, IPC 채널 `disclaimer:get`/`disclaimer:acknowledge`)를 그대로 import해 사용한다.

**Related Requirements:** PRD-OBD-REQ-001~004, PRD-DISC-REQ-002, PRD-RSCH-REQ-001/005, PRD-GAP-REQ-003.
