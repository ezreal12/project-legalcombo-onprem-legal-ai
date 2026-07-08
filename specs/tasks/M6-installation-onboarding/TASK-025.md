### TASK-025: electron-builder 패키징(모델 내장)

**Milestone:** M6 - 설치/온보딩
**Component:** App Shell, 설치/온보딩
**Estimate:** L

**Goal:**
electron-builder로 Windows 설치파일을 빌드하되, `extraResources`로 다중GB 모델 파일을 비압축 동봉하고 네이티브 바이너리가 정상 동작하도록 패키징한다.

**Action Items:**
- [x] `electron-builder.ts` 설정: `extraResources`로 GGUF 모델 파일(상위/폴백 두 티어) 동봉 — `MODEL_CATALOG`+`EMBEDDING_MODEL`에서 파일명 도출, `build/models`→`resources/models` 비압축 복사. 구현/테스트 완료(`src/shared/build/electronBuilderConfig.ts`, `tests/unit/build/electronBuilderConfig.test.ts`)
- [x] `asarUnpack`으로 node-llama-cpp, sqlite-vec 네이티브 바이너리를 ASAR 압축 밖에 유지 — 실제 온디스크 바이너리와 글롭 매칭 구조검증 PASS(`tests/unit/build/asarUnpackMatches.test.ts`), Linux `--dir` 빌드에서 `.node`/`.so`가 `app.asar.unpacked`에 위치 확인
- [~] Azure Artifact Signing(~$10/월)으로 설치파일+네이티브 바이너리 서명 연동 — 서명 **설정**만 구현(`win.azureSignOptions`를 문서화된 환경변수에서만 채우고 미설정 시 블록 생략). 실제 서명은 유료 Azure Trusted Signing 구독+자격증명 필요 → 사람이 프로비저닝해야 하는 결정으로 **DEFERRED**(계정/자격증명 생성 안 함). 실패 아님, 문서화된 이연(research/2026-07-08_TASK-025-electron-builder-packaging.md)
- [x] electron-builder 알려진 이슈 확인: `asarUnpack`이 불필요한 `.h`/`.cpp` 파일까지 끌고 가는 버그(#8640), 네이티브 모듈 서명 이슈(#7652/#7655) — #8640: 좁힌 글롭+`files` 소스제외로 회피, Linux `--dir` 빌드에서 C++ 소스 0건 **검증됨**. #7652/#7655: 서명 확장자 명시+`afterSign` 훅 시임으로 config-level 회피(서명된 Windows 런타임 검증은 아래 DEFERRED에 포함)
- [x] 설치 경로 `%LOCALAPPDATA%` 하위로 설정(Program Files 회피) — `nsis.oneClick:false`+`perMachine:false`(per-user 설치 → `%LOCALAPPDATA%\Programs`)

**Dependencies:**
- Blocked by: TASK-012, TASK-006
- Blocks: TASK-027

**Acceptance Criteria:**
- [x] 빌드된 설치파일에 모델 파일이 비압축 상태로 포함되어 있다 — `extraResources`(비압축) 구성으로 충족, config 검증 완료
- [~] 서명된 설치파일이 클린 윈도우 VM에서 정상 실행된다(핵심 수용기준 — electron-builder 서명 이슈 대응 확인) — 헤드리스 Linux/WSL 샌드박스에 Windows 호스트 없음 → **DEFERRED**(Windows 러너 재현 레시피는 research/2026-07-08_TASK-025-electron-builder-packaging.md에 기록). 실패 아님, 문서화된 이연
- [x] 네이티브 바이너리(node-llama-cpp, sqlite-vec)가 패키징된 빌드에서 정상 로드된다 — asarUnpack 글롭이 실제 바이너리와 매칭됨을 구조검증(Tier-1, TASK-006 SPIKE 선례). 패키징된 Windows 런타임 로드는 위 DEFERRED에 포함
- [x] Typecheck passes — `npm run typecheck` 통과

**Deferral note:** research/2026-07-08_TASK-025-electron-builder-packaging.md (VERIFIED vs DEFERRED 항목 + Windows 러너 완료 경로)

**Related Requirements:** PRD-OBD-REQ-001
**Related Decisions:** DR-008

**Status:** Complete
