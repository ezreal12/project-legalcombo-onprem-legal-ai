# LegalCombo

온프레미스·CPU 전용·오프라인 텍사스 법률 리서치 데스크톱 앱 (Electron + TypeScript + React)

Last updated: 2026-12-20

## 주요 기능 / 용도

- **텍사스 법률 코퍼스 수집**: CourtListener 분기 벌크 스냅샷에서 텍사스 판례(`tex`, `texapp`, `texcrimapp`)를 스트리밍으로 추출하고(`src/main/ingestion/caselaw/`), Texas Legislative Council(TLC) 공식 소스에서 31개 텍사스 법령 코드를 내려받아 파싱한다(`src/main/ingestion/statutes/`).
- **하이브리드 검색 인덱스**: `@lancedb/lancedb` 기반 BM25 + 벡터(IVF-PQ) 검색 인덱스를 빌드하고 `current.json` 포인터 원자적 스왑으로 교체한다(`src/main/rag/index/README.md`).
- **로컬 LLM 추론**: `node-llama-cpp`를 Electron `utilityProcess`에서 실행한다. 하드웨어 RAM 티어에 따라 GGUF 모델을 선택한다(`src/shared/llm/modelCatalog.ts`: Qwen3-8B/4B, 임베딩 Qwen3-Embedding-0.6B).
- **인용 검증·커버리지 갭·디스클레이머**: 인용 존재/유효성 검증(`src/main/rag/citations/`), 확신도 미달 시 커버리지 갭 응답(`src/main/rag/coverage/`), 최초 1회 및 답변 상시 디스클레이머(`src/renderer/src/components/DisclaimerGate.tsx`, `DisclaimerModal.tsx`)를 포함한다.
- **매터 문서 로컬 RAG**: PDF/DOCX 업로드 문서를 매터 단위로 격리해 암호화 저장하고 sqlite-vec로 검색한다(`src/main/matterDocs/`, `src/main/db/`).
- **암호화 저장소**: SQLCipher 저장소, OS credential store(`safeStorage`) 기반 KEK + 랜덤 DEK 봉투암호화, 복구 코드 기반 재해 복구(`src/main/crypto/`, `src/main/bootstrap.ts`).
- **감사로그**: 질의 단위 append-only 로그, 해시 체인과 Ed25519 체크포인트 서명 검증, 검색 및 PDF/CSV 내보내기(`src/shared/audit/`, `src/main/ipc/audit*Ipc.ts`).
- **설치 마법사**: 하드웨어 감지 → 모델 검증 → 코퍼스 다운로드 → 오프라인 준비 확인 단계로 구성된다(`src/renderer/src/components/InstallWizard.tsx`, `src/renderer/src/install/wizardSteps.ts`).

## 사용법 / 실행 방법

### 사전 준비

```bash
npm install
```

`npm install`은 Electron 바이너리 다운로드를 위해 네트워크가 필요하다. CI(`.github/workflows/ci.yml`)는 Node.js 24를 사용한다.

`better-sqlite3-multiple-ciphers`는 네이티브 애드온이므로 Node(Vitest)와 Electron(`dev`, E2E)의 ABI가 다르다. `NODE_MODULE_VERSION` 불일치가 나면 사용할 런타임에 맞게 재빌드한다.

```bash
npm run rebuild:node       # Node용 — npm run test:unit 전에
npm run rebuild:electron   # Electron용 — npm run dev / npm run test:e2e 전에
```

### 실행·빌드

```bash
npm run dev            # Electron 앱 개발 실행 (electron-vite, HMR)
npm run build          # typecheck + electron-vite build → out/{main,preload,renderer}
npm run typecheck      # tsc --noEmit (node + web 프로젝트)
```

디스플레이가 없는 Linux/WSL 호스트에서는 `xvfb-run -a`로 감싼다.

```bash
xvfb-run -a npm run dev
```

### 테스트

```bash
npm run test:unit                 # Vitest 단위 테스트
xvfb-run -a npm run test:e2e      # 빌드 후 Playwright _electron E2E
npm run test:integration          # RUN_LIVE_INGEST=1 라이브 통합 테스트 (실제 네트워크 다운로드 포함)
```

디스플레이가 있는 머신에서는 `xvfb-run -a` 접두사를 뺀다. CI는 `npm ci`, `npm run typecheck`, `npm run test:unit`만 실행하며 E2E와 패키징은 돌리지 않는다.

### 패키징

```bash
npm run build:unpack   # release/ 아래에 언팩 앱 생성 (어느 OS에서나 가능)
npm run dist:win       # NSIS .exe 설치 프로그램 — Windows 또는 Linux + Wine 필요
```

설정은 `electron-builder.ts`(로직은 `src/shared/build/electronBuilderConfig.ts`)에 있다. `asarUnpack`으로 `better-sqlite3-multiple-ciphers`, `@lancedb/lancedb`, `sqlite-vec`, `node-llama-cpp` 네이티브 바이너리를 풀고, 다중 GB GGUF 모델은 `dist:win` 전에 `build/models/`에 준비해 두면 압축 없이 `resources/models/`로 복사된다(모델 파일은 저장소에 커밋되지 않는다). Azure Trusted Signing은 `AZURE_TRUSTED_SIGNING_ENDPOINT`, `AZURE_CODE_SIGNING_ACCOUNT_NAME`, `AZURE_CERTIFICATE_PROFILE_NAME` 환경변수가 모두 있을 때만 설정된다.

### 코퍼스 수집·인덱스 빌드 CLI

```bash
npm run ingest:caselaw -- \
  --snapshot=2026-06-30 \
  --out=./corpus \
  --courts=tex,texapp,texcrimapp \
  [--tables-dir=./downloads] \
  [--limit=N] \
  [--sample=10]

npm run build:index -- \
  --corpus=<corpus 경로> \
  --index-out=<인덱스 출력 경로> \
  --models-dir=<임베딩 GGUF 디렉터리> \
  [--limit=N]
```

판례 수집 CLI의 상세 옵션과 산출물 형식은 `src/main/ingestion/README.md`, 인덱스 빌드·스왑 구조는 `src/main/rag/index/README.md`, 법령 파싱 파이프라인은 `src/main/ingestion/statutes/README.md`에 정리되어 있다.

## 저장소 구조

```
src/
  main/        Electron 메인 프로세스: bootstrap/암호화, db, ingestion, rag, llm, matterDocs, ipc, errorLog
  preload/     contextBridge (contextIsolation 유지)
  renderer/    React UI (Vite 루트, 설치 마법사·리서치·매터·감사로그 컴포넌트)
  shared/      Electron 비의존 공용 타입·설정 (llm, rag, audit, corpus, matter, ingestion 계약)
  utility/     utilityProcess 호스트 (LLM·코퍼스 작업)
tests/
  unit/        Vitest 단위 테스트
  integration/ 라이브 통합 테스트
  e2e/         Playwright _electron E2E
  fixtures/    테스트 픽스처 (CourtListener CSV, 법령 HTML, 문서 샘플)
specs/
  product_specs.md   제품 요구사항 (EARS PRD)
  architecture/      아키텍처 문서 및 결정 기록(11-decisions)
  tasks/             마일스톤 M1~M6 태스크 문서와 상태 (_index.md)
research/       데이터 소스·암호화·RAG 스택 등 리서치 문서
C17/            제품 리서치 원자료
.github/workflows/ci.yml   typecheck + unit test CI
electron-builder.ts        electron-builder 설정 (TASK-025)
CLAUDE.md, .claude/, GROUNDWORK-README.md, setup-groundwork.sh   개발 보조 도구(Claude Code groundwork) 설정 및 문서
```

## 요구사항 / 주의사항

- `package.json`은 `"private": true`, `"license": "UNLICENSED"`로 되어 있다.
- 런타임/도구 버전은 `package.json`에 고정되어 있다: Electron 33.3.1, electron-vite 2.3.0, electron-builder 25.1.8, React 18.3.1, TypeScript 5.6.3, Vitest 2.1.8, Playwright 1.49.1.
- 코퍼스 수집과 설치 마법사의 코퍼스 다운로드 단계는 외부 소스(CourtListener, TLC)에 접근하므로 네트워크가 필요하다. 수집·인덱싱이 끝난 뒤의 질의·매터 문서·감사로그는 로컬에서 동작하도록 설계되어 있다(`specs/product_specs.md`).
- `specs/tasks/_index.md` 기준 M1~M6 대부분의 태스크는 Complete이며, TASK-028(클린 Windows VM 설치 검증)은 Not Started이다.
- Windows 설치 프로그램(`dist:win`)은 Windows 호스트 또는 Wine이 있는 Linux에서만 만들 수 있고, `build:unpack`은 그 제약 없이 패키징을 검증할 수 있다.
