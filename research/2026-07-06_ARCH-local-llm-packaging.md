# ARCH: 로컬 LLM 추론 엔진 + 데스크톱 패키징 리서치

**조사일**: 2026-07-06
**목적**: `/groundwork:design-architecture` 1번 결정영역("앱 패키징/런타임")과 2번 결정영역("로컬 LLM 추론 엔진") 근거자료
**신뢰도**: High (아키텍처 권고), Medium/Low (일부 정량 수치 — 본문에 표시)

---

## 결론 요약

**런타임: llama.cpp을 `llama-server` 사이드카로 번들.** MIT, ~118k stars, Ollama/LM Studio/GPT4All/Jan의 실질 표준 코어이자 앱에 임베드하도록 설계된 유일한 주요 런타임. CPU 전용 구동 가능, Vulkan으로 벤더 무관 GPU 가속, `--embeddings`로 임베딩까지 동일 런타임에서 서빙 — 생성+검색을 한 엔진으로 통일 가능.

**Ollama는 번들 대상에서 제외.** 백그라운드 데몬 구조라 오프라인 GUI 실패 사례 다수 보고됨, Windows 업데이터에 **CVE-2026-42248**(서명검증 없이 성공 반환, CVSS 7.7) 공개취약점 존재.

**모델: 7-8B 모델을 GGUF Q4_K_M 양자화**(RAM 여유 시 Q5_K_M), 약한 기기용 3-4B Q4_K_M 폴백 티어. Q4 미만 금지. Apache-2.0/MIT 후보: IBM Granite 4.1(RAG 특화 튜닝), Qwen3/3.5, Gemma 4(라이선스가 Apache-2.0로 변경됨), Phi-4-mini(MIT), Ministral 3. **레거시 법률 파인튜닝(SaulLM, 2024년 이후 정체)보다 최신 범용모델+강한 검색/리랭킹이 더 나음.**

**패키징: Docker는 명시적으로 기각.** WSL2/가상화 필요, 관리자권한/재부팅 필요, 네이티브 창 없음, NVIDIA 전용 GPU, 250인/$1000만 매출 초과 시 유료 라이선스 — 이 프로젝트의 모든 요구사항(CLI 없음/오프라인/저사양 하드웨어)과 충돌. **Electron+node-llama-cpp**(성숙도, 단일 언어, 인프로세스) 또는 **Tauri+llama.cpp 사이드카**(작은 풋프린트, 추론을 C++에 유지) 중 선택. 모델 파일은 **비압축 외부 동반 파일**로 배포(첫 실행 다운로드 금지). **Azure Artifact Signing**(~$10/월, 개인개발자 가능)으로 서명, EV 인증서는 불필요.

**🚨 법률 리스크 캐비엇 — 필수 요구사항으로 취급할 것**: 상용 법률 RAG 도구(Westlaw 33%, Lexis+ 17%)조차 17-33% 환각률을 보이며, 소형 로컬모델은 프론티어 모델보다 사실충실도가 낮음. 따라서 **결정론적 인용 존재검증(자체 코퍼스 대조) + 원문인용 귀속 + 변호사 강제검수**는 "기능"이 아니라 필수 제품 요구사항. ABA Opinion 512, N.D. Texas 판사 Brantley Starr의 AI공시 상시명령과 직결.

---

## 상세 근거

### 런타임 비교
- **llama.cpp**: MIT, 임베드/정적링크 설계, CPU 전용 구동, Vulkan 크로스벤더 가속(CUDA 설치 불필요), `--embeddings`로 임베딩 겸용. 트레이드오프: semver 없음, C API 잦은 변경 → 특정 빌드 고정 필요(현재 ~b9838). `node-llama-cpp`(v3.x, Electron 공식 템플릿, 프리빌트 Metal/CUDA/Vulkan 바이너리) 또는 `llama-server`(OpenAI 호환 localhost API) 두 방식.
- **Ollama 기각 근거**: 포트 11434 백그라운드 데몬(임베드 라이브러리 아님), 오프라인 GUI 실패 이슈(#11632), 자동재시작 이슈(#14761), Windows 서비스등록 문제(#10713), CVE-2026-42248/42249(서명미검증 → 지속형 RCE 상승).
- **Microsoft Foundry Local/ONNX Runtime GenAI**: Windows 네이티브지만 GGUF가 아닌 ONNX(개발자의 양자화 강점과 안 맞음), 서비스로 동작, 실행공급자를 Windows Update로 받아옴(완전 오프라인과 충돌) → 비권장.

### 모델 선정
- 7-8B Q4_K_M(~7-9GB) 16GB 기기 기준, 3-4B Q4_K_M(~2.5GB) 8GB 약한 기기 기준.
- 임베딩: **Qwen3-Embedding-0.6B**(Apache-2.0, 법률특화 MLEB 벤치마크 소형 오픈모델 중 최고 77.13 NDCG@10, ~0.4-0.6GB, 동일 llama.cpp 런타임에서 구동).
- 리랭커: bge-reranker-v2-m3(MIT) 또는 Qwen3-Reranker-0.6B(Apache-2.0) — 법률RAG 논문들이 반복적으로 "생성모델이 아니라 검색/리랭킹 품질이 정확도 병목"이라 지목.
- **회피 대상**: Llama 4(EU 거주자 사용금지 라이선스, 소형 dense 변형 없음), Cohere Command R7B(비상업 CC-BY-NC), voyage-law-2/법률 파인튜닝(API 전용이거나 정체).

### 패키징/설치
- **Docker 기각 상세**: WSL2/Hyper-V+펌웨어가상화 필요, ~6GB, 브라우저로 창 위임(네이티브 창 없음), GPU는 WSL2 경유 NVIDIA만, 라이선스 임계값(250인 미만+매출 $1000만 미만만 무료, 정부는 항상 유료).
- **설치파일**: 기본 NSIS 스텁은 ~2GB 제한(32비트 정수) → **Inno Setup**(무료 상업이용) `external`+`nocompression` 플래그로 다중GB GGUF를 비압축 동반파일로 배포, 복사 후 체크섬 검증, 설치경로는 `%LOCALAPPDATA%` 하위(Program Files 금지).
- **서명**: Azure Artifact Signing(~$10/월, 개인 미국/캐나다 개발자 가능) — EV 인증서는 이제 SmartScreen 우회효과 없음(Microsoft 공식 발표), 표준 OV로 충분.
- **CPU 호환성**: AVX2 전제 빌드가 기본값인데, 구형CPU(정확히 이 타깃층에 많음)에서 `illegal instruction`(SIGILL)로 즉시 죽음 — **no-AVX2 베이스라인 + AVX2 빌드 최소 2티어**를 만들고 런치 시 CPU 플래그 감지 후 분기 필수.
- **RAM 적합성**: 총 RAM이 아니라 가용 RAM 기준 티어 선택, OS/앱 오버헤드 4-6GB 제외 계산, 안 맞으면 로딩 자체를 하드블록(스와핑으로 "먹통처럼 느려짐" 방지).
- **GPU 폴백**: 조용한 GPU→CPU 폴백 금지 — UI에 명시("GPU가 이 모델엔 작아서 CPU로 실행 중") 안 하면 사용자가 "먹통"으로 오인해 문의 폭주.
- **프리필 지연**: RAG는 특히 프리필(검색된 컨텍스트 주입) 단계가 CPU에서 병목 — 4천 토큰 컨텍스트에 18~57초+ 소요 가능(첫 토큰 나오기 전). 배치크기 조정, KV캐시 재사용, 진행상태 UI 필수.
- **업데이트**: 자체 제작 업데이터 금지(Ollama CVE가 정확히 이 실패사례) — Tauri 서명 업데이터 또는 electron-updater 같은 검증된 도구만 사용, 모델 파일은 앱쉘과 분리해 별도 버전관리(체크섬 고정, 재개가능 다운로드).

---

## 함정(Pitfalls) 요약

| 심각도 | 함정 | 결과 | 대응 |
|---|---|---|---|
| Critical | AVX2 전제 단일빌드 | 구형CPU 즉시 크래시 | 2개 CPU 티어 + 런치 시 플래그감지 |
| Critical | 가용 RAM 아닌 총 RAM 기준 사이징 | OOM 또는 스와핑으로 먹통처럼 느려짐 | 가용 RAM 감지 + 하드블록 |
| Critical | 법률 환각을 예외케이스로 취급 | 상용도구조차 17-33% 환각 | 결정론적 인용검증+원문귀속+강제검수를 핵심 요구사항화 |
| Critical | 자체 제작 업데이터 / Ollama 번들 | CVE-2026-42248급 취약점 | 서명검증되는 검증된 업데이터만 사용 |
| Critical | 네이티브 바이너리 미서명 | Windows Defender가 악성코드로 오탐, 설치 자체 실패 | Azure Artifact Signing으로 전부 서명 |
| Major | Ollama를 런타임으로 채택 | 데몬 감독 부담, 오프라인 실패 이력 | llama-server 직접 번들 |
| Major | 조용한 GPU→CPU 폴백 | "먹통" 오인 문의 폭주 | UI에 명시적 표시 |
| Major | 프리필 지연 무시 | RAG 특유의 첫 응답 전 긴 대기 | 진행상태 UI, KV캐시 재사용 |
| Major | GPU 로더 DLL 미검증 번들 | 특정 GPU에서 기기 0개 인식(9.6→52 tok/s 사례) | 실기기 QA, 폴백 런타임 유지 |
| Major | Docker 컨테이너로 배포 | 모든 요구사항과 충돌 | 네이티브 GUI 설치파일 |
| Major | 다중GB 모델을 기본 NSIS/첫실행다운로드에 의존 | 2GB 제한, 오프라인 요구 위반 | Inno Setup 외부 비압축 동반파일 |
| Minor | EV 인증서 구매 | SmartScreen 우회 효과 없음(비용낭비) | 표준 OV(Azure Artifact Signing) |
| Minor | 사이드카 프로세스 방치 | 좀비 프로세스, 서명 별도 필요 | 모든 종료경로에서 명시적 kill |

## Deprecated (2026 기준)
- GGML 포맷 → GGUF로 완전 대체
- 레거시 ARM 리패킹 양자화(Q4_0_4_4 등) → K-quants(Q4_K_M)
- AutoGPTQ/AutoAWQ → GPTQModel/llm-compressor (GGUF만 쓴다면 무관)
- Electron Squirrel.Windows → NSIS+electron-updater
- macOS altool → notarytool
- GPT4All 데스크톱 앱 → 사실상 EOL(2025-02 이후 개발 정체), LM Studio/Jan/AnythingLLM이 유지되는 대안

## 리서치 갭 (미검증 항목)
- 3-4B 모델의 RAG 그라운딩 실사용 적합성 — 벤치마크 상충, 실제 텍사스 법률질의로 A/B 테스트 필요
- 양자화가 RAG 충실도(faithfulness)에 미치는 영향 직접 연구 없음(일반 벤치마크에서 추정)
- 14B Q4 CPU 전용 tok/s 실측 벤치마크 부재(메모리대역폭 모델 기반 추정치)
- SaulLM 등 법률파인튜닝 vs 최신 범용모델의 동일 파이프라인 apples-to-apples 법률RAG 벤치마크 부재
- 소형 로컬모델이 법률인용 그라운딩에서 프론티어 모델보다 더 환각하는지 직접측정 없음(일반영역 연구+상용RAG 기준선에서 추론)
- 벡터DB 선택(sqlite-vec vs LanceDB)은 텍사스 판례 코퍼스 실제 크기에 좌우 — 별도 리서치(`2026-07-06_ARCH-vector-db-rag-stack.md`) 참조
- node-llama-cpp의 최신 Electron/Node 버전 ABI 호환성 미문서화, 단일 유지관리자 리스크

## 주요 출처
- https://github.com/ggml-org/llama.cpp (MIT, 임베드 설계)
- https://cert.pl/en/posts/2026/04/CVE-2026-42248/ (Ollama Windows 업데이터 취약점)
- https://huggingface.co/Qwen/Qwen3-Embedding-0.6B (법률 MLEB 벤치마크)
- https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart
- https://jrsoftware.org/ishelp/topic_filessection.htm (Inno Setup 외부파일)
- https://www.americanbar.org/news/abanews/aba-news-archives/2024/07/aba-issues-first-ethics-guidance-ai-tools/ (ABA Opinion 512)
- https://docs.docker.com/subscription/desktop-license/ (Docker 라이선스 임계값)
