### TASK-001: Electron+TypeScript 프로젝트 스캐폴드

**Milestone:** M1 - 기반+보안
**Component:** App Shell
**Estimate:** S

**Goal:**
node-llama-cpp 공식 Electron 템플릿 기반으로 main/preload/renderer 빌드 파이프라인이 동작하는 프로젝트 뼈대를 만든다.

**Action Items:**
- [x] `npm create node-llama-cpp@latest -- --template electron-typescript-react`로 프로젝트 초기화 (동등 스캐폴드를 수동 구성 — 오프라인/비대화형 환경)
- [x] electron-vite 빌드 설정 확인, dev/prod 빌드 스크립트 동작 검증
- [x] electron-builder 설정(`electron-builder.yml`) 확인, Windows 타깃 기본 설정
- [x] 리포지토리 구조 정리(`src/main`, `src/preload`, `src/renderer`)
- [x] Vitest(단위테스트) + Playwright(`_electron.launch()` E2E) 하네스 초기 설정
- [x] README에 로컬 개발 실행법 기록

**Dependencies:**
- Blocked by: None
- Blocks: TASK-002, TASK-003, TASK-004, TASK-005, TASK-006

**Acceptance Criteria:**
- `npm run dev` 실행 시 빈 Electron 창이 뜬다
- `npm run build`로 프로덕션 빌드 산출물이 생성된다
- Vitest 샘플 테스트 1개, Playwright E2E 샘플 테스트 1개 통과
- Typecheck passes

**Related Requirements:** PRD-OBD-REQ-001(간접 — 설치파일의 전제)
**Related Decisions:** DR-001

**Status:** Complete
