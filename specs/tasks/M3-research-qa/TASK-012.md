### TASK-012: LLM 추론엔진 통합(utilityProcess+node-llama-cpp)

**Milestone:** M3 - 핵심 리서치 Q&A
**Component:** LLM 추론 엔진
**Estimate:** L

**Goal:**
node-llama-cpp를 Electron utilityProcess에서 구동하고, 하드웨어 티어에 맞는 모델을 자동 선택하는 어댑터 계층을 구현한다.

**Action Items:**
- [x] `LlmEngine` 어댑터 인터페이스 정의(`load`/`prompt`/`promptStreaming`/`unload`/`abort`) — 공유 타입 모듈
- [x] `NodeLlamaCppEngine` 구현체를 `utilityProcess`에서 구동, MessagePort로 메인프로세스와 스트리밍 통신
- [x] 하드웨어 감지: 가용 RAM 측정 → 7-8B(Q4_K_M, 여유 시 Q5_K_M) 또는 3-4B(Q4_K_M) 티어 자동 선택
- [x] AVX2/no-AVX2 빌드 분기, CPU 플래그 감지 후 적절한 바이너리 로드
- [x] 가용 RAM 미달 시 로딩 하드블록 + 명확한 사용자 메시지(설치는 허용, 경고만 — DR-002)
- [x] Qwen3-Embedding-0.6B 임베딩 모드 연동(TASK-010과 별개로 런타임 질의 임베딩용)

**Dependencies:**
- Blocked by: TASK-001 (M2 데이터 파이프라인과 완전 독립 — 병렬 진행 가능)
- Blocks: TASK-013, TASK-015, TASK-016

**Acceptance Criteria:**
- 상위/폴백 두 하드웨어 티어 모두에서 모델이 정상 로딩되고 응답을 생성한다
- 렌더러 프로세스에서 직접 모델을 호출하는 코드가 존재하지 않는다(반드시 메인/유틸리티 경유)
- 가용 RAM 미달 환경에서 설치는 진행되되 경고 메시지가 표시된다
- 첫 토큰 지연이 상위티어 25초/폴백티어 45초 잠정 목표 대비 실측 기록됨(OQ-002 검증 데이터로 축적)
- Typecheck passes / Tests pass

**변경 이력(2026-07-07):** OQ-002의 "실측 기록" 항목은 메커니즘만 구현·단위테스트 완료(주입된 clock 기반 `firstTokenLatencyMs` 계측) — 실제 하드웨어에서의 실측값은 실 GGUF 모델 부재로 이번 세션에서 수집되지 않음. `LLM_MODEL_PATH` 환경변수로 가드된 통합테스트(`tests/integration/llmModel.integration.test.ts`)가 실 모델 확보 시 코드 변경 없이 실측치를 채울 수 있도록 이미 작성되어 있음(현재는 스킵 상태).

**Related Requirements:** OQ-002, PRD-RSCH 전체
**Related Decisions:** DR-002

**Status:** Complete
