### 4.2 LLM 추론 엔진
**Responsibility:** 사용자 질의에 대한 답변 생성, 문서 임베딩, (파일럿 대상) 리랭킹.
**Technology:** llama.cpp 기반, Ollama 배제(CVE-2026-42248, 데몬 구조 리스크). 하드웨어 가용 RAM 기준 2티어: 7-8B Q4_K_M(여유 시 Q5_K_M) / 3-4B Q4_K_M 폴백. v1 고정 모델은 Qwen3 계열(임베딩모델 Qwen3-Embedding-0.6B와 생태계 일치). AVX2/no-AVX2 빌드 분기, 가용 RAM 미달 시 로딩 하드블록.

**프로세스 통합 방식 확정(2026-07-07, 태스크 생성 리서치):** 별도 HTTP 사이드카(`llama-server`)가 아니라 **`node-llama-cpp`를 Electron `utilityProcess`에서 구동**하는 방식 채택 — node-llama-cpp 공식 Electron 스캐폴드(`npm create node-llama-cpp@latest -- --template electron-typescript-react`, electron-vite+electron-builder+TS)가 존재하고, Electron 팀 자체 참고구현(`@electron/llm`, 탐색적 프로젝트지만 패턴은 확립됨)이 정확히 이 방식(모델을 utilityProcess에 로드, Mojo IPC로 토큰 스트리밍, 프로세스당 모델 1개)을 씀. 렌더러 프로세스에서 직접 호출하면 크래시 — 반드시 메인/유틸리티 프로세스 경유.

**Interfaces:** 오케스트레이터(메인 프로세스)로부터 프롬프트+검색컨텍스트 수신, IPC(MessagePort)로 응답 스트리밍. 타입이 있는 `LlmEngine` 어댑터 인터페이스(`load/prompt/promptStreaming/unload/abort`)를 공유 모듈에 정의하고 그 뒤에 `NodeLlamaCppEngine` 구현을 두는 것이 확립된 시애덤(utilityProcess 경계 자체가 어댑터 이음매 역할).

**Key Design Notes:** 모델 교체 가능한 어댑터 인터페이스 뒤에 구현 — v1은 Qwen3 하나만 빌드/검증, 대안 모델 비교평가는 `/groundwork:swarm-design-architecture`로 추후 진행(§12 OQ 참조). 프리필 지연(4천 토큰 컨텍스트에 18~57초+) 대응 진행률 UI 필수. node-llama-cpp는 ASAR 압축 대상에서 제외(`asarUnpack`)해야 함 — 압축돼 있으면 네이티브 바이너리 로드 실패.
**Related Requirements:** OQ-002(하드웨어 최소사양), PRD-RSCH 전체.
