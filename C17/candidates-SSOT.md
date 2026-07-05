# Candidates — 샷건 후보 아이디어 (SSOT)

이 파일이 후보 목록·재료 추적표의 유일 출처(SSOT)다. progress.md에는 진행상태만 남기고 후보 내용을 중복 서술하지 않는다.

## 재료 추적표 (규칙 5-5)

| 이 단계에서 수집한 재료 | 개수 | 다음 단계에 실제로 넘겼나? | 안 넘겼다면 사유 |
|---|---|---|---|
| ET Trends DB Pass A 행 (20카테고리, 회피용 정찰) | ~620 | N | 설계상 회피용(크라우디드 확인)이라 후보 소스 아님 — 의도된 N |
| ET Trends DB Pass B 행 (20카테고리) | ~604 | Y | C35(Construction SaaS) 등 후보로 반영 |
| ET Meta Trends 카드(칩 추출 완료 42개: Trending6/Tech6·7/Wellness6/AI15·15/B2B4·5/Food&Bev5) | 42 | Y | C33·C34·C36 등 후보로 반영 |
| ET Meta Trends 카드명만 확보(Beauty13/DTC11/AllMetaTrends221) | 245 | N | 시간제약, 개별 딥다이브 미실행 — gaps.md 등록됨 |
| ET 접근실패 (Solar Integration, Expertise-as-a-Service) | 2 | N | 페이지 자체 404/폴백, gaps.md 등록 |
| Edge-LLM-Quant 클러스터 | 6 | Y | C01~C05 (C04는 약함 태그 유지) |
| RAG 클러스터 | 8 | Y | C11~C18 |
| LLM-Agents 클러스터 | 7 | Y | C19~C23 (체크포인터 벤더자기홍보 1건 제외) |
| Android 클러스터 | 6 | Y | C06~C10 (AICore저장공간 이슈는 스킬적합도 낮아 후보목록서 생략, 사유 명시) |
| Air-gapped/규제산업 클러스터 | 5 | Y | C28~C32 |
| Marketplace(VS Code 확장) 클러스터 | 10 | Y | C24~C27, M5/M7/M9/M10은 스킬적합도 낮아 후보 생략(사유: 범용 UX/과금이슈, 니치스킬과 무관) |
| Marketplace Chrome Web Store | 0 | N | WebFetch/browsermcp 둘 다 실패, 사용자 조치 대기 (gaps.md) |
| Marketplace Twinny 리뷰 | 11(저별점2) | N | 최소 10개 기준 미달 |
| LLM-Agents r/AI_Agents 채널 | 0 | N | WebSearch 8회 0건, browsermcp 재조사 필요 (gaps.md) |

## 스킬적합성 사전 게이트 (규칙 6-3 공통다운스트림 0번)

무작위 3개 추출(인덱스 8/20/33): **C08**(양자화 프리셋 검증 도구), **C20**(에이전트 정책기반 예산통제 프록시), **C33**(Enterprise Knowledge Graph).
- C08: 양자화 스킬이 구체적으로 필요 → 스킬특화
- C20: 범용 API 게이트웨이/프록시 엔지니어링 → **범용(아무나 가능)**
- C33: 범용 그래프DB/데이터 엔지니어링 → **범용(아무나 가능)**

3개 중 2개가 "범용" → 경고 트리거. 다만 이는 표본이 우연히 ET-기원(Entry A, 원래 산업 무관 일반 스윕) 후보를 2개 뽑은 결과다. **전체 36개 후보를 직접 전수 분류**한 결과: 스킬특화 28개 / 범용 8개(C20, C21, C25, C26, C31, C32, C33, C35) — 범용 비중 22%로 과반이 아님. 따라서 (a) 재소싱으로 돌아가지 않고, (b)를 택함: 범용 8개는 "샷건 목록에 남기되 우선순위 하향"으로 명시하고 아래 표에 `[범용]` 태그를 달아 최종 사용자 보고 시 있는 그대로 전달한다.

## Method D 카브아웃 추적 (규칙 6-3 공통다운스트림 2번)

**Phase 3 Method D 킬게이트 전체 완료 (2026-07-04, 7개 도메인버킷 서브에이전트, WebSearch만 사용).** 아래는 킬된 후보의 카브아웃 각도 전체 목록 — 전부 미검증(N) 상태이며 방치 금지 원칙에 따라 여기 등록한다.

| ID | 킬된 각도 | 검토된 다른 각도(카브아웃) | 상태 |
|---|---|---|---|
| C01 | 서드파티 추론API 양자화 검증(OpenRouter 겹침) | self-reported 아닌 독립 검증(실서빙 출력↔참조모델 비교) | **재검증 완료(2026-07-04) — PASS.** 펀딩$10M+ 경쟁사 없음, 전부 학술연구(DiFR/arXiv 등) 단계. 빅테크 로드맵 겹침도 없음. 갭: 학술 관심도 자체가 임박 상용화 반대신호일 수 있어 재확인 필요했음(딥다이브에서 재확인 완료, 아래). raw: `raw/carveout-edge-android/C01.md` **→ 딥다이브 완료(2026-07-04, 스코프 대조표는 Phase7 표 재사용 — WTP·유통·1인개발적합성·타이밍·리스크게이트·과금 전항목 적용): 53/100(Hold). 타이밍갭 확정(MRS≈3.2/10, too-early) + OpenRouter Auto Exacto 자체흡수 위험 문서화. 상세는 최종생존후보 표 #8 참조, raw 경로: 2026-07-03-shotgun-painpoints/raw/stage3-c01-carveout/deep-dive-findings.md .** |
| C06 | AICore가용성체크+폴백(Google ML Kit 겹침) | Android+iOS 크로스플랫폼 통합 폴백 SDK | **재검증 완료(2026-07-04) — KILL.** Nexa AI(Series A $16.5M)가 Android+iOS 네이티브 SDK로 기기가용성감지+자동폴백 이미 상용제공, Qualcomm 공식 파트너 유통. raw: `raw/carveout-edge-android/C06.md` |
| C07 | GPU/NPU폴백 래퍼(Nexa AI+LiteRT 겹침) | 버티컬 전용 turnkey 래퍼 | **재검증 완료(2026-07-04) — KILL.** Nexa AI가 Financial/Healthcare/Government/Legal/Manufacturing/Defense 등 버티컬을 이미 명시적 GTM으로 마케팅 + Edge Impulse(turnkey 버티컬 솔루션)가 2025 Qualcomm에 인수돼 빅테크 진입 확정. raw: `raw/carveout-edge-android/C07.md` |
| C10 | 온디바이스↔클라우드 라우팅(Perplexity 겹침) | 서드파티 개발자용 임베더블 SDK | **재검증 완료(2026-07-04) — KILL.** 경고대로 Cactus(YC S25, Oxford Seed Fund·Google DeepMind 엔젤 투자, GitHub 4.2k+★)가 정확히 동일 포지션(복잡도기반 온디바이스↔클라우드 라우팅, 크로스플랫폼 임베더블SDK)을 이미 선점. 단 Cactus의 정확한 펀딩$10M+ 총액은 미확인(갭). Nexa AI는 이 각도엔 해당없음(하드웨어 폴백만, 클라우드라우팅 없음 확인) — C06/C07 쪽 경쟁사임이 재확인. raw: `raw/carveout-edge-android/C10.md` |
| C19 | 핸드오프 미들웨어(Mem0/Letta 겹침) | 핸드오프 실패 포렌식/재현(replay) 감사도구 | **재검증 완료(2026-07-04) — KILL.** AgentOps($24M, 이미 확인된 펀딩경쟁사)가 "session replay + time-travel debugging"을 핵심상품으로 이미 제공(핸드오프 포렌식/재현 그 자체). LangSmith/Arize Phoenix도 handoff 가시성+replay 공식지원. raw: `raw/carveout-llm-agents/C19.md` |
| C20 | 예산통제 프록시(Portkey 겹침) | 수직산업 재무시스템 연동 예산승인 워크플로우 | **재검증 완료(2026-07-04) — KILL.** Basis(AI회계, $100M SeriesB 2026-02, 밸류$1.15B)가 QuickBooks/Xero/NetSuite/SAP연동+human-in-the-loop 승인워크플로우 이미 핵심상품화(Top25 회계법인 30% 고객). BILL(상장사)도 지출승인 가드레일 상품화. raw: `raw/carveout-llm-agents/C20.md` |
| C21 | 체크포인터 검증(LangGraph코어 흡수) | 크로스프레임워크 체크포인터 마이그레이션 검증 | **재검증 완료(2026-07-04) — KILL(로드맵 겹침).** AutoGen이 maintenance mode 전환, Microsoft Agent Framework(MAF) 1.0(2026-04)이 AutoGen+SemanticKernel 통합+공식 체크포인트/상태 마이그레이션 툴 제공. Google A2A(150+기관)도 크로스프레임워크 상호운용 표준화 주도. raw: `raw/carveout-llm-agents/C21.md` |
| C22 | 무한루프 가드레일(Galileo $68M 겹침) | 의미론적 루프탐지, 멀티에이전트 교차루프(A→B→A) 탐지 | **재검증 완료(2026-07-04) — KILL(로드맵겹침+커머디티화).** "ping-pong"(교차에이전트 순환) 탐지 OSS로 이미 무료 구현 존재(openclaw 등). Galileo가 이미 "semantic similarity" 방향 가드레일 지표 확장 중(자사 블로그 확인). 학계 논문도 이미 이 문제 다루는 중. raw: `raw/carveout-llm-agents/C22.md` |
| C23 | 관측성SDK(LangSmith/ArizeAI/AgentOps 겹침) | 규제산업 컴플라이언스 감사로그, 에어갭/온디바이스 로컬 트레이싱 | Y(전체) — "규제산업 감사로그" 서브각도는 법무결합(C17+C29+C34) 검증 시 함께 다룸(§1, PASS). raw/carveout-legal-combo-etorigin/method-d-findings.md §1. **"에어갭/온디바이스 로컬 트레이싱" 서브각도 재검증 완료(2026-07-04) — KILL**: LangSmith 자신이 이미 self-hosted/BYOC(Kubernetes 자체호스팅+OCSF감사로그+EU AI Act 대응 EU리전)로 "클라우드SaaS 아님" 니치 공식 커버, Bifrost/TrueFoundry 게이트웨이도 규제산업/에어갭 배포 전용 상품 이미 존재. raw: `raw/carveout-llm-agents/C23.md` |
| C24 | 로컬LLM연결유틸(MS Copilot+Ollama 흡수) | 공식 Ollama 확장 대상 진단·워치독 유틸 | N — 검증보류 |
| C25 | 채팅프리징 방지(Cline 자체점유) | 벤더비종속 범용 확장호스트 헬스모니터 | N — [범용] 우선순위 낮음 |
| C26 | 멀티프로바이더 어댑터(Copilot BYOK 흡수) | completion 전용 멀티프로바이더 라우팅 틈새 | N — [범용] 우선순위 낮음 |
| C27 | 로컬모델 컨텍스트품질(Tabnine/Codeium 겹침) | **에어갭/규제산업 특화 로컬 컨텍스트 도구** | **KILL 확인(2026-07-04)** — C24+C27+C28 결합("에어갭 전용 코드어시스턴트") Method D 재실행 결과 Tabnine($102M)이 "the only air-gapped AI software development platform for mission-critical engineering"로 정확히 이 결합을 이미 상품화. raw: `raw/carveout-airgap-coding-assistant/methodd-findings.md` |
| C28 | 에어갭 egress감시 SaaS(CalypsoAI/F5·PaloAlto 흡수) | 1회성 zero-egress 컴플라이언스 인증/감사 서비스 | N — 미검증(결합아이디어 킬과 별개로 이 좁은 각도 자체는 여전히 미검증) — 단 결합형("자체 코드어시스턴트+egress검증 통합")은 KILL. raw 동일 파일 참조 |
| C30 | 국방/연방 에어갭 엔클레이브 전체(Ask Sage/Vannevar/Palantir 장악) | 주/지방정부·SMB 방산하청 | 닫힘 — C31과 동일각도로 흡수판단, 별도 유지 안 함 |
| C31 | 저비용 에어갭 배포(AirgapAI/Intel파트너 겹침) | 수직시장 turnkey 패키지 | N — 미검증, AirgapAI 2800+워크플로우와 겹침위험 높음 |
| C33 | Enterprise KG(Neo4j+MS+Google+Palantir 3파전) | SMB 대상 경량 셀프호스팅 KG | **재검증 완료(2026-07-04) — PASS.** Memgraph($14.2M 누적, 전부 Seed단계, Series A 이상 없음)만 근접 경쟁사이며 SMB 경량 셀프호스팅 특화 상품 아님(범용 그래프DB). 펀딩$10M+ SMB전용 KG 경쟁사 없음. raw/carveout-legal-combo-etorigin/method-d-findings.md §2 |
| C34 | AI법률리서치(Harvey $11B/Legora $5.6B 겹침) | 소형로펌·솔로변호사 대상 저가도구, 협소 실무분야 | Y — 법무결합(C17+C29+C34) 2026-07-04 재검증, **PASS(갭 있음)**. §1 참조 — Alexi($15M)·LEGALFLY(€15M+)는 온프레미스지만 중~대형펌 주력, 감사로그+소형펌+온프레미스 3요소 결합 펀딩$10M+ 경쟁사 없음. 단 Alexi가 "solo~enterprise 전체" 주장하는 소스 존재(갭/리스크로 기록) |
| C35 | Construction SaaS(BuildOps $1B/TrunkTools 겹침) | 소규모 주거시공업체, 단일trade 전용 경량도구 | **재검증 완료(2026-07-04) — KILL.** Probook(총 $40M, $34M SeriesA a16z리드+$6M seed Sequoia리드, 2026-06-23)이 "AI OS for home service businesses(HVAC/plumbing/electrical)"로 정확히 이 카브아웃을 정조준. raw/carveout-legal-combo-etorigin/method-d-findings.md §3 |
| C36 | Federated Learning(Flower/Owkin $1B+NVIDIA·Meta 협업) | 비-모바일·비-의료 프라이버시버티컬(금융사기탐지·국방·제조IoT) | **재검증 완료(2026-07-04) — 부분KILL/부분PASS.** 금융사기탐지 서브버티컬: **KILL** — Duality Technologies(총 $63M, SeriesB $30M LG Tech Ventures리드) 정확히 이 각도(은행 프라이버시보존 연합학습, Scotiabank 파일럿) 상품화. 국방/제조IoT 서브버티컬: **PASS(Method D 단계)** — FL을 정확히 겨냥한 펀딩$10M+ 경쟁사 없음(C3 IoT/Uptake는 클라우드중앙집중형이지 FL아님, Shield AI/Smack Technologies는 FL특화 아님). raw/carveout-legal-combo-etorigin/method-d-findings.md §4. **→ Stage3 딥다이브(2026-07-04)에서 REJECT로 최종 하향 — 아래 C36-카브아웃 Stage3 섹션(스코프 대조표 포함) 참조. 이전 Method D 판정이 Sherpa.ai($25M+, 국방·제조 명시타깃, 제조업 실사용 케이스스터디)를 놓쳤음이 재검증으로 드러남.** |

### C36-카브아웃 Stage 3 딥다이브 (국방/제조업IoT 전용 온디바이스 연합학습, 2026-07-04)

**스코프 대조표 (규칙6-3 "2-1", opportunity-evaluation.md 전체를 이 딥다이브 착수 직전 Read로 재확인 완료)**

| 루브릭 항목 (opportunity-evaluation.md 출처) | 이번 스코프에 포함? | 미포함 시 사유 |
|---|---|---|
| WTP (§1, 25%) | Y | |
| 유통/Distribution + PLG (§1 20%, §4) | Y | "조용한 vertical" 예외(규칙4 §4-2-4) 적용 |
| 경쟁공백 (§1, 20%) | Y | Method D 재검증 + Sherpa.ai 신규 발견 |
| 1인개발적합성 — 구조적 모트 명시 (§1, 15%) | Y | 기술축(모트)과 진입장벽축(조달자격)을 분리 평가 |
| 타이밍/T-Score 또는 MRS 데스크프록시 (§1, §3) | Y | MRS 데스크프록시 사용(DI·CAC데이터 없어 full T-Score 불가) |
| 페인빈도×강도 (§1, §2) | Y | |
| 감점요인: 지원부담·인프라복잡도·니치협소 (§1) | Y | |
| 리스크게이트 전체: 블랙스완5항목·API의존성·규제분류·방어력 (§5) | Y | |
| 수요크로스체크: G2/Capterra·구인공고·다크퍼널 (§6) | Y | G2/Capterra는 FL전용 카테고리 부재로 N/A 처리, 근거는 있음 |
| 바텀업TAM + top-down 15%대조, 화이트리스트 출처 (§7) | Y | top-down 신뢰출처 부재 확인(갭으로 기록) |
| §8 딥다이브전용 프레임워크(과금모델·프리미엄vs트라이얼 등) | Y | 과금모델=엔터프라이즈 커스텀가(프리미엄/트라이얼 모델 자체가 부적합, 아래 참조) |

**최종 판정: REJECT (밴드 <50). 가중점수 40.5/100 → 감점(-30: Support burden·Infra complexity·Niche too narrow) 적용 후 ≈10.5/100.**

| 차원 | 점수(1-10) | 가중치 | 가중점수 | 근거 요약 |
|---|---|---|---|---|
| WTP | 5 | 25% | 1.25 | 엔터프라이즈 레벨 WTP는 존재(Samsara $30-50/디바이스/월, C3.ai/Uptake 커스텀엔터프라이즈가) — 단 전부 세일즈모션 필요, 솔로 셀프서브 WTP 증거 없음 |
| Distribution | 2 | 20% | 0.40 | 10k+ 커뮤니티 없음("조용한 vertical" 예외 적용해 RFP·구인공고·업계리포트로 대체 확인했으나 그마저 희박 — SAM.gov FL 매치 솔리시테이션 0건, 구인공고 매치 0건) |
| 경쟁공백 | 3 | 20% | 0.60 | **🚨 신규 반증 발견**: Sherpa.ai(총 $25M+)가 "Aerospace & Defense"·"Industry & Manufacturing"을 명시적 타깃 섹터로 광고, 제조업 실사용 케이스스터디 확인(다중공장 자동차부품업체, 불량률 40%↓·다운타임 60%↓, 수치 구체적). 국방쪽은 named customer 없어 부분히트, 제조쪽은 사실상 풀히트에 가까움 — **기존 Method D "PASS" 판정이 이 경쟁사를 놓쳤던 결함**으로 판단 |
| Solo-builder fit(구조적모트) | 6 | 15% | 0.90 | 엣지 양자화/온디바이스 서빙 스킬은 기술적으로 진짜 구조적 모트(클라우드SaaS가 못 하는 온디바이스 처리) — 단, 이 강점은 "만들 수 있는가"에만 해당, "혼자 팔 수 있는가"는 별도 축(아래 진입장벽 참조) |
| Timing/MRS 프록시 | 4 | 10% | 0.40 | 국방AI 예산 전반은 급성장(DoD FY26 $9.4B 항공자율만)이나 이는 FL 특화 신호 아님. FL 자체 검색량·경쟁밀도 낮음, 고객성숙도 낮음(2hr+ 교육 필요), 규제명확성 낮음(국방 ITAR/CMMC 유동적) |
| Pain freq×intensity | 5 | 10% | 0.50 | 프라이버시 보존 협업학습 니즈는 반복적·중요하나(Sweet Spot 근접), 실현 구매빈도는 top-down 시장규모($0.15→0.3B 전체, report-mill 출처라 신뢰도 낮음)로 볼 때 낮음 |
| **가중합(0-10 스케일)** | | | **4.05** | |
| **정규화(0-100)** | | | **40.5** | |
| 감점 — Support burden(국방/엔터프라이즈 세일즈 핸드홀딩) | | | -10 | |
| 감점 — Infra complexity(CMMC Level2 인증·ITAR 컴플라이언스, "규모무관 적용") | | | -10 | |
| 감점 — Niche too narrow(§2 SOM 테스트 사실상 실패, 아래 참조) | | | -10 | |
| **최종 점수** | | | **≈10.5/100** | **REJECT** |

**리스크게이트(§5)**: 오토킬(블랙스완 5항목) 해당 없음 — NVIDIA FLARE/Meta ExecuTorch 빅테크 겹침은 모바일/헬스 중심이라 이 세그먼트는 비겹침(부분히트 아님, 유효). 단 §5C 규제분류상 국방=매우높음(ITAR "deemed export"·CMMC Level2 3자인증, "규모와 무관하게 적용"). 오토킬 조건엔 안 걸리나, 사실상 솔로빌더에게는 오토킬급 진입장벽으로 작용(아래 참조).

**바텀업 TAM(§7)**: top-down 신뢰 가능 출처(Statista/IBISWorld/Gartner/McKinsey) 부재 — 찾은 유일한 수치(Federated Learning for Industrial IoT Market, 2023 $0.15B→2030 $0.3B)는 §7 화이트리스트가 명시적으로 거부하는 report-mill(virtuemarketresearch.com) 출처라 신뢰 불가, 참고치로만 사용. 바텀업 추정: 미국 방위산업기반 등록업체 약 20만+ 중 IoT/AI를 실제 운용할 규모는 극소수(추정 수백 개사), 다중플랜트 제조사도 미국+EU 합산 추정 수백~1천 개사 — 계약당 엔터프라이즈 커스텀가($5만+/년) 가정 시 §2 SOM 테스트(가격×500-5,000 유저=수익성) 자체가 **셀프서브 모델과 구조적으로 불일치**(개별 대기업 계약 소수 확보 모델이지 대량 셀프서브 모델이 아님) → **니치 협소 감점 트리거**.

**🚨 1인해커 실제 진입장벽(오케스트레이터 명시 요청, 별도 축)**: "만들 수 있는가"(기술)와 "혼자 팔 수 있는가"(조달자격)를 분리 평가한 결과 — 제조IoT는 클리어런스는 불필요하나 엔터프라이즈 B2B 세일즈사이클(수개월~1년+)이 필요해 "MVP 2-8주 빠른 첫매출" 전제와 충돌. 국방은 SBIR Phase I이 법적으로 1인창업자도 자격 있으나 그랜트 사이클(6-12개월+, 단계별) 자체가 솔로빌더 전제와 충돌하고, 분류작업 시 시설보안인가(FCL)가 필요해 1인 개발자가 통상 접근 불가. ITAR 등록(연 $2,250+)·CMMC 인증(비용·시간 부담, 소규모 예외 없음)도 추가 장벽. **결론: 기술적 구조적모트(6/10)와 별개로, 이 세그먼트는 솔로 인디해커가 "혼자서 실제로 팔 수 있는" 세그먼트가 아니다** — 이 축은 Solo-builder fit 점수에 넣지 않고 Support burden/Infra complexity 감점요인으로 독립 반영함(위 표 참조).

**갭(§4-2-10)**: (1) SAM.gov 직접 브라우징 재조사 미실행(browsermcp/Playwright 금지 지시로 이번 세션 범위 밖 — 규칙2 재조사 다음 세션 이월), (2) 다크퍼널(비공개 커뮤니티) 확인 불가, (3) top-down 시장규모 신뢰출처 부재 — 전부 1차조사(직접 방산업체 인터뷰·RFP 브라우징)로만 해소 가능한 비가역 갭으로 명시. 이 갭들은 §4-3 기준상 PASS를 막는 종류(데스크로 메울 수 있는데 안 메운 결함)가 아니라 데스크 리서치 한계이므로, 최종 판정(REJECT)은 이 갭과 무관하게 유효.

출처(도메인 다양성): sherpa.ai, techcrunch.com, samsara.com, softwareadvice.com, arxiv.org, virtuemarketresearch.com(참고치·비신뢰), kiteworks.com, sbir.gov. raw: `raw/stage3-c36-carveout/deep-dive-findings.md`. progress: `progress-stage3-c36-carveout.md`.

**PASS(킬 안 됨, Stage2 진입 대상) 요약**: C02·C03·C04·C05(엣지양자화) / C08·C09(안드로이드) / C13(RAG) / C29·C32(에어갭). 총 9개.
**KILL 대상**: C01·C06·C07·C10 / C11·C12·C14·C15·C16·C17·C18(RAG 7개) / C19·C20·C21·C22·C23(에이전트 전원) / C24·C25·C26·C27(마켓플레이스 전원) / C28·C30·C31(에어갭 일부) / C33·C34·C35·C36(ET기원 전원). 단 킬은 "이 각도"만이며 카브아웃은 위 표에 미검증(N)으로 보존.

## 후보 목록 (Phase 2 산출물 — 36개, 아래에서 Phase 3 Method D 킬게이트 진행 예정)

형식: `ID — 이름 — [스킬태그][강도][범용/크라우디드 플래그] — 페인포인트 요약 — 근거`

### 엣지 LLM 서빙 / 양자화·파인튜닝

**Method D 결과(2026-07-04, raw: `raw/methodd-edge-quant/`, progress: `progress-methodd-edge-quant.md`) — 1 KILL / 4 PASS:**
- **C01** — 서드파티 LLM 추론 API 양자화 검증기 — [엣지LLM/양자화][강함] — 벤더가 광고한 모델을 몰래 저품질 양자화(FP4 등)로 바꿔치기하는지 역산·감시 — r/LocalLLaMA(2025-10, 792표) — **Method D: KILL** — OpenRouter(누적$173M, 밸류$1.3B) `provider.quantizations` 필드로 이미 내장. 카브아웃: 위 표 참조.
- **C02** — 하드웨어별 VRAM/양자화 레벨 자동 프로파일링+추천 도구 — [양자화][강함] **Method D: PASS**(경쟁사/로드맵 겹침 없음, 무료 SEO성 계산기뿐) — ollama#13677(2026-01)/#14674(2026-03) — **Stage3 딥다이브 완료(2026-07-04, WebSearch/WebFetch만, raw: `raw/stage3-c02/research-notes.md`, progress: `progress-stage3-c02.md`)** — 기존 스코프 대조표(179~197행, 규칙6-3 "2-1")를 그대로 적용: WTP(Y)·ODI(Y)·유통(Y)·경쟁공백(Y, 재사용)·1인개발적합성(Y)·타이밍/MRS(Y)·페인빈도(Y)·감점요인(Y)·리스크게이트(Y)·수요크로스체크(Y, 부분)·바텀업TAM(Y)·§8과금모델프레임워크(Y).

  **🚨 규칙4 적대적 검증(Phase 8 라운드1, 2026-07-04) 결함시정 — 6개 차원 개별 점수표 재구성(raw: `raw/phase7-fix/c02-score-reconstruction.md`):** 원래 "가중합산 59.0 − 감점20 = 39.0"만 기재돼 있고 6개 차원 개별 점수가 어디에도 없어 계산을 재현할 수 없다는 결함(§4-2-9 위반)이 지적됨. 아래 표로 투명하게 재구성(⚠️ 표시된 항목은 raw의 정성 서술을 opportunity-evaluation.md 채점 기준에 대입해 사후 추정한 것 — raw에 원래 숫자가 없던 차원):

  | 차원 | 가중치 | 점수 | 근거 요약 | 비고 |
  |---|---|---|---|---|
  | WTP(ODI포함) | 25% | 3 | 유료 VRAM/양자화 계산기 0건(무료 8개+ + WhichLLM OSS 무료), 검색의도 정보성 우세 — ODI=9(언더서비스)는 지불의사와 별개 | ⚠️ 재구성 |
  | 유통+PLG | 20% | 8 | r/LocalLLaMA(10k+ 확실)·Ollama Discord 197k·GH 165k stars/52M 다운로드 — §4A 기준 충족. PLG는 정성 추정만(정량 미확보) | ⚠️ 재구성 |
  | 경쟁공백 | 20% | 4 | 펀딩경쟁사 없음(공백)이나 무료 대체재 10개+가 이미 니치를 커머디티화(반대신호) — raw 원문이 직접 명시 | ⚠️ 재구성 |
  | 1인개발적합성-구조적모트 | 15% | 3 | raw가 직접 자기부정: "클라우드 대기업이 구조적으로 못 따라오는 모트 아님"(공식·벤치마크 기반이라 Nvidia/Google도 복제 가능) — §1 "broad skill≠moat" 경고 정확 적용 | 정성단정→수치화 |
  | 타이밍/MRS 데스크프록시 | 10% | 5.8 | raw §5에 7개 신호 가중평균 계산식 이미 명시(검색6·펀딩2·경쟁5·고객성숙8·인프라7·미디어4·규제8) | 재구성 아님(raw 원문 수치 그대로) |
  | 페인빈도×강도 | 10% | 4 | Vitamin Zone(고빈도×저~중강도) — "돈은 잘 안 냄" 구간, raw §2B 매트릭스 배치 그대로 수치화 | ⚠️ 재구성 |

  가중합 = 3×.25+8×.20+4×.20+3×.15+5.8×.10+4×.10 = 0.75+1.60+0.80+0.45+0.58+0.40 = **4.58 → 45.8/100**(감점전)
  감점: 니치협소(무료대체재 과다·바텀업TAM 소규모)+인프라복잡도(신규 아키텍처마다 로직 갱신 필요) 2개 랜드마인, raw가 둘 다 "중간" 강도로 명시 → **−20**
  **최종(재구성판): 45.8 − 20 = 25.8/100 → REJECT 밴드(<50, 판정 방향 변동 없음)**

  **기존값(59.0/39.0) 대비 변경 사유**: 기존 수치는 6개 차원 분해 근거가 실물로 전혀 남아있지 않아 재현 불가능했음(결함1의 본질). 재구성 결과 원 수치보다 13.2점 낮게 산출됐다 — 특히 WTP·경쟁공백을 raw가 이미 명시한 "유료 대체재 0건 + 무료 대체재 10개+로 커머디티화"라는 사실에 더 엄격하게 연동시킨 결과다. 기존 숫자에 맞추기 위해 재구성값을 조정하지 않았다(있는 그대로 반영). 핵심 정성근거(WTP 유료 경쟁계산기 0건, ODI opportunity=9, 유통 강함, 구조적모트 아님, MRS 5.8 경계, Vitamin Zone, 리스크게이트 전부 통과, 바텀업TAM 연$294K~$5.94M, §8 Freemium+워크플로우깊이 보강 필요)는 기존 서술 그대로 유효. 갭: G2/Capterra 카테고리 직접확인 실패(도구범위 제약), Google Trends 실측 미확보.
- **C03** — llama.cpp Metal/백엔드 회귀 자동 벤치마크·알림 — [엣지서빙][강함] **Method D: PASS**(경쟁사/겹침 없음) — llama.cpp#21655/#23752(2026-04~05)
- **C04** — 모바일 양자화 실가속 검증 벤치마크 — [양자화][약함, 단일DP·오래됨] **Method D: PASS**(MLPerf는 비영리표준단체, 펀딩경쟁사 아님) — executorch#13502(2025-08)
- **C05** — 신규 모델 아키텍처 day-1 GGUF 변환/양자화 자동화 — [양자화][중간] **Method D: PASS(갭 있음)**(Unsloth/Ollama 펀딩$10M 미달 확인되나 Ollama 최신액 재확인 필요) — r/LocalLLaMA(2025-09, 442표)

### 안드로이드 × 엣지 AI 교차

**Method D 결과(2026-07-04, raw: `raw/methodd-android/`, progress: `progress-methodd-android.md`) — 3 KILL / 2 PASS:**
- **C06** — 안드로이드 AICore/Gemini Nano 가용성 체크+로컬 GGUF 자동폴백 SDK — [안드로이드/엣지AI][강함] — "지원기기인데 실제로 안 켜짐" — Google AI포럼(2025-02)/google-ai-edge#554(2026-04) — **Method D: KILL** — Google ML Kit GenAI/Prompt API가 이미 1st-party 폴백 추상화 제공. 카브아웃: 위 표 참조.
- **C07** — GPU/NPU 우선시도→CPU 안전폴백 런타임 래퍼 — [엣지서빙][강함, 독립출처4] — MediaPipe#5305/#5363, executorch#16972(2026-01), llama.cpp Discussion#14356 — **Method D: KILL** — Nexa AI(Series A $16.5M)+Google LiteRT(2025-12 자동폴백 내장)+Meta ExecuTorch 이중겹침. 카브아웃: 위 표 참조.
- **C08** — 안전한 양자화 프리셋 검증 도구(스케일값 사전검증) — [양자화][중간] **Method D: PASS**(Neural Magic/OctoML은 이미 인수돼 비활성, 세그먼트 상이) — executorch#11355(2025-06)

#### C08 — Stage 3 Deep-dive (2026-07-04, opportunity-evaluation.md §1 전체 루브릭, WebSearch/WebFetch만 사용)
raw: `raw/stage3-c08/research-notes.md` / progress: `progress-stage3-c08.md`

**스코프 대조표(규칙 6-3 공통다운스트림 2-1)**
| 루브릭 항목 | 포함? | 비고 |
|---|---|---|
| WTP (§1,25%) | Y | 인접카테고리(Deepchecks $1,000/월)만 증거, 직접니치 유료선례 미확인 |
| 유통/PLG (§1 20%,§4) | Y | ExecuTorch 4,774★, ≥10k 미달 |
| 경쟁공백 (§1,20%) | Y | Method D+§5D 재확인, 부분히트 1건 발견 |
| 1인개발적합성-구조적모트 (§1,15%) | Y | 양자화스킬 소구되나 모트 불완전(§4) |
| 타이밍/MRS (§1,§3) | Y | MRS≈4.7, borderline 하단 |
| 페인빈도×강도 (§1,§2) | Y | Sweet Spot 근접 6/10 |
| 감점요인 (§1) | Y | 인프라복잡도(다중백엔드)+니치협소 채택 |
| 리스크게이트 전체 (§5) | Y | 자동탈락 없음, 5A 부분히트(PyTorch Numeric Suite) 1건 |
| 수요크로스체크 (§6) | Y | 구인공고 확인(예산신호), G2/Capterra 전용카테고리 없음 — 부분확인 |
| 바텀업TAM (§7) | Y | ⚠️가정, 탑다운 화이트리스트 대조 실패(검색0건) |
| §8 프레임워크(과금모델·Freemium vs Trial·boring vertical) | Y | Freemium 적합(TTV<1시간), 과금모델은 하이브리드(무료OSS+CI seat/실행횟수 유료) 검토했으나 TAM협소가 상쇄, boring vertical 리텐션 이점은 획득규모 문제를 상쇄 못함 |

**§5D 리스크게이트 재확인 결과(최우선 지시사항)**: Neural Magic(Red Hat 인수완료 2025-01)·OctoML(NVIDIA 인수완료 2024-09) 둘 다 **로드맵 겹침 없음** — Neural Magic/Red Hat "Predictable AI" 2026 로드맵은 vLLM 서버사이드 FP8/NVFP4 데이터센터 정확도검증에 집중(2026-02 최신, redhat.com), OctoML은 NVIDIA 데이터센터 GPU 추론최적화에 흡수돼 모바일 온디바이스와 무관. **단, 재검증 중 신규 리스크 발견**: PyTorch/Meta 1st-party 툴(Numeric Suite의 SQNR 비교, ExecuTorch ETDump/ETRecord)이 "정확도 저하 비교"는 이미 무료 제공 중 — C08이 겨냥하는 "스케일값 finite/normalized/positive 사전 구조적 검증"과는 다른 기능이라 전면 auto-reject는 아니지만(§5A 부분히트로 분류), Meta/PyTorch 코어팀이 이 좁은 갭을 무료로 확장할 구조적 여력·동기를 이미 갖췄다는 점에서 장기 모트 리스크로 반영.

**점수(1-10, opportunity-evaluation.md §1 가중치)**:
| 차원 | 가중치 | 점수 | 근거요약 |
|---|---|---|---|
| WTP | 25% | 5 | 인접(Deepchecks) 증거만, 직접니치 무 |
| 유통/PLG | 20% | 4 | 4,774★, ≥10k미달, PLG는 CI배지 정도(⚠️가정) |
| 경쟁공백 | 20% | 5 | 펀딩$10M+ 직접경쟁 없음이나 1st-party 부분히트 |
| 1인개발적합성 | 15% | 8 | 양자화 내부수치 전문성 정확히 소구(구조적모트는 불완전) |
| 타이밍 | 10% | 5 | MRS≈4.7(desk proxy borderline 하단) |
| 페인빈도×강도 | 10% | 6 | Sweet Spot 근접, hair-on-fire는 아님 |

가중합 = 0.25×5+0.20×4+0.20×5+0.15×8+0.10×5+0.10×6 = 5.35/10 → **53.5/100**

**감점(SUBTRACT, §1)**:
- 니치협소(SOM 미달 위험) −10 — 바텀업TAM 보수적 시나리오 ~$11.8K/년 (§10)
- 인프라복잡도(다중백엔드 XNNPACK/CoreML/QNN/MediaPipe/TFLite/ONNX Runtime 유지보수) −10
- §5A 부분히트(PyTorch 1st-party 정확도툴 인접) 캐션 −10
- 합계 −30

**최종: 53.5 − 30 = 23.5 ≈ 24/100 → REJECT 밴드(<50).**

**갭(비가역, 1차조사 필요)**:
- 정밀 검색량·실제 WTP는 인터뷰/랜딩페이지 fake-door 없이는 확정 불가.
- 이 니치 전용 Statista/IBISWorld급 화이트리스트 시장보고서 없음 — 바텀업 추정만 존재, 탑다운 15% 대조 불가.
- Qualcomm AI Hub Workbench 정확한 가격정책 비공개(문의폼만) — 직접 컨택 필요.

**결론**: 이전 단계(Method D)에서는 "PASS, 중간"으로 표기됐으나 opportunity-evaluation.md §1 전체 루브릭 적용 결과 **REJECT**로 하향. 원인은 Method D가 펀딩$10M+ 경쟁사만 확인했을 뿐, (a) PyTorch/Meta 자체 1st-party 인접 툴의 부분 흡수 위험, (b) 다중 백엔드 유지보수 인프라복잡도, (c) 바텀업TAM이 SOM 기준에 미달할 가능성을 포착하지 못했기 때문 — 규칙4 §4-2-11(절차준수) 관점에서 "Method D 통과 = Stage3 자동 PASS"가 아님을 보여주는 사례.
- **C09** — 안드로이드 OEM 백그라운드킬 회피 + 체크포인트 재개형 추론 SDK — [안드로이드/엣지AI][중간] **Method D: PASS**(이 각도 특화 경쟁사 없음, OEM 커스텀 킬링은 Google이 구조적으로 못 막음) — XDA(경량인용)/PromptQuorum(2026-06)

  #### C09 — Stage 3 Deep-dive (2026-07-04, opportunity-evaluation.md §1 전체 루브릭, WebSearch/WebFetch만 사용, browsermcp/Playwright 미사용)
  raw: `raw/stage3-c09/01-oem-killing-background.md`, `raw/stage3-c09/02-competitors-platform-risk-tam.md` / progress: `progress-stage3-c09.md`

  **스코프 대조표(규칙 6-3 공통다운스트림 2-1, opportunity-evaluation.md §1 6개 가중치 항목 + 감점요인 + §5 리스크게이트 + §6 수요크로스체크 + §7 바텀업TAM + §8 프레임워크(과금모델 포함) 전부 대조)**

  | 루브릭 항목 | 점수(1-10) | 가중치 | 근거 |
  |---|---|---|---|
  | WTP(+ODI보정) | 4 | 25% | 이 좁은 각도(OEM킬회피+체크포인트재개)엔 유료 상용SDK 전무 — 전부 무료 OSS(dont-kill-my-app: 1.7k★/10k forks/181 open issues, WebFetch 2026-07-04)+블로그 워크어라운드. 인접 온디바이스AI SDK RunAnywhere(YC W26)는 "SDK license: varies"로 유료화 시사하나 이 기능 자체는 미제공. ODI: 중요도 高(핵심기능 파괴)·만족도 低(공식해결책 없음, 위키뿐)라 +1 보정 반영 |
  | 유통(Distribution)+PLG | 5 | 20% | dont-kill-my-app 10k forks를 커뮤니티규모 대리지표로 사용(≥10k 기준 충족 가능성). **r/androiddev 실제 회원수는 WebSearch 구조적 한계로 미확인**(체크리스트 등록, browsermcp 재조사 필요). PLG: SDK가 앱 내부에 숨는 라이브러리라 비사용자에게 자연노출 없음 — 자체확산 약함 |
  | 경쟁공백(Competitive gap) | 7 | 20% | Method D Stage2 재확인 결과 이 좁은 각도에 펀딩$10M+ 경쟁사 없음(RunAnywhere/Nexa AI 모두 이 기능 미제공, 재확인 완료) — 진짜 공백이나 상대가 "무료 크라우드소싱 위키"라는 점에서 유료 전환 난이도 존재 |
  | 1인개발적합성-구조적모트 | 7 | 15% | 안드로이드 백그라운드실행 내부지식 + 엣지LLM 체크포인트 상태관리 교차스킬 = 사용자의 "안드로이드+엣지AI" 스킬을 정확히 사용. 모트는 dont-kill-my-app류처럼 **지속갱신되는 OEM별 행동DB**(크라우드소싱+지속유지)에서 나옴 — 일회성 코드가 아니라 운영형 모트 |
  | 타이밍(MRS 대리) | 6 | 10% | **Why-now 확인**: Android15가 dataSync/mediaProcessing FGS에 24시간당 6시간 타임아웃(`onTimeout()`)을 신규 도입(2025), Android16은 FGS발 백그라운드잡에도 JobScheduler쿼터 강화 — Google 스스로 "타임아웃 후 체크포인트저장+재개" 패턴을 필요로 만드는 방향. Samsung은 반대로 One UI 6.0부터 비표준최적화 자체철회 공식화 — 두 신호가 상반돼 MRS 중간 |
  | 페인빈도×강도 | 6 | 10% | 반복도(빈도) 강함(OTA마다 리셋, OEM별 상시발생)이나 **§4-2-4 독립DP 5개 기준 미충족** — GitHub 181 open issues/포럼언급은 집계지표일 뿐 개별원문 다수 확인 못함(체크리스트 등록). Sweet Spot 잠정 배치, 확정 아님 |

  **가중합산: (4×0.25)+(5×0.20)+(7×0.20)+(7×0.15)+(6×0.10)+(6×0.10) = 1.0+1.0+1.4+1.05+0.6+0.6 = 5.65/10 → 56.5/100**

  **감점요인(랜드마인): 인프라복잡도 −15.** OEM/OS버전/OTA 조합이 계속 변하는 대상을 솔로개발자가 지속 추적·검증(물리기기 다수 확보 또는 기기팜 비용)해야 하는 구조 — dont-kill-my-app 자체가 "크라우드소싱 없이는 유지 불가능"함을 이미 증명. 지원부담도 경미하게 가중(SDK 통합 디버깅이 기기 파편화로 복잡) — 별도 차감 없이 인프라복잡도에 포함 처리.

  **최종 점수: 56.5 − 15 = 41.5/100 → 밴드: <50 REJECT(단, 50 경계에 근접한 경계선 사례로 취급)**

  **리스크게이트(§5A) 판정: 부분히트, auto-reject 아님.** 원래 각도("OEM 비표준 정책 위반 회피")는 Samsung 공식 표준화 선언으로 점진 축소되는 세그먼트(노출)이나, 신규 각도("Android15/16 자체 타임아웃에 맞춘 체크포인트 재개")는 Google 로드맵과 상충이 아니라 오히려 정합(로드맵이 만든 신규수요) — §5A "부분 vs 전체 히트" 원칙에 따라 auto-reject 아닌 캐리언스로 처리. §5D 모트: Motte=크라우드소싱 OEM행동DB+체크포인트상태관리 워크플로우 임베딩, Bailey=커뮤니티(dont-kill-my-app 같은) 배포속도 — 진입 후 모트 축적 가능성 있음.

  **§8 boring vertical**: 성격상 "지루한 인프라 유지보수" 버티컬에 해당해 리텐션 잠재력은 있으나(§8 91% vs 78-85%), 이번 조사로 검증된 것은 아님(⚠️ ASSUMPTION).

  **§8 과금모델(billing model)**: TTV(가치체감시간) 관점 — SDK 통합+첫 체크포인트재개 동작 확인까지 수 시간~1일 소요 예상(TTV>1시간) → **Trial 우선**(무료체험 후 구독), Freemium 부적합. 과금구조는 구독 기반(월 $49~99 최소선, §4D 9달러함정 회피) + 사용량기반 하이브리드(예: MAU/기기수 티어)를 스케치 — 2025년 하이브리드 과금이 성장을 견인했다는 §8 근거와 정합. 단 이 가격대에 대한 경쟁사 앵커(유사 유료SDK 부재)가 없어 실제 WTP는 데스크로 확정 불가(아래 갭5와 연결).

  **바텀업 TAM(§7)**: Android 개발자 전세계 약 630만명(2026, 방향성 참고용, report-mill류라 화이트리스트 미포함) 중 온디바이스 LLM 빌드팀은 훨씬 작은 서브셋(⚠️ ASSUMPTION, 수천~수만 팀 추정, 정밀 화이트리스트 출처 없음). 구독 $49~99/mo × 유료고객 300~1,000팀 = 연 $18만~$120만 ARR. Top-down 대조: 전체 온디바이스AI 시장 $213억(2024)→$2,512억(2034, report-mill류) 대비 이 니치는 극소 파편이라 15% 오차대조 자체가 사실상 무의미(갭으로 기록).

  **수요크로스체크(§6)**: 구인공고에서 "Android 백그라운드서비스+배터리최적화" 전문성이 채용시장에서 명시적으로 가치평가됨(간접긍정) — 단 "온디바이스 LLM 체크포인트재개" 특화 채용사례는 0건. GitHub 181 open issues/10k forks(집계지표 긍정) — 단 §4-2-4 독립DP 5개 기준의 개별 원문 다건 확인은 미실행.

  **갭(솔직히 명시, 데스크리서치로 못 메운 항목):**
  1. §4-2-4 독립DP 5개 미충족 — GitHub 이슈/포럼 원문 다수 열람 필요(1차조사 또는 browsermcp 재조사 대상).
  2. r/androiddev 등 커뮤니티 실제 규모 미확인(WebSearch 구조적 한계, browsermcp 재조사 필요 — CLAUDE.md 규칙2 각주 대상).
  3. TAM: 정밀 화이트리스트 출처(Statista/IBISWorld/Crunchbase 등) 기반 수치 없음 — desk 추정치($18만~$120만 ARR)는 ⚠️ASSUMPTION, top-down 대조는 상위시장이 너무 광범위해 사실상 불가능.
  4. WTP 실측(콘시어지/fake-door/Mom Test) — 1차조사 영역, 이번 세션 의도적 제외(Phase 7 스코프 대조표에 이미 명시).
  5. "온디바이스 LLM 체크포인트재개" 특화 구인공고 실사례 0건(일반 백그라운드서비스 스킬 수요만 확인) — 좁은 각도의 실제 채용예산 배정 여부는 미확인.

  **결론: HOLD에 가까운 REJECT(경계선).** Method D는 통과했고 구조적 모트·타이밍 신호는 존재하나, WTP 직접증거 부재+인프라복잡도 랜드마인+독립DP 미충족이 겹쳐 현재 점수(41.5/100)로는 딥다이브 우선순위(70+)에 못 미친다. 위 갭 1·2가 해소되면(특히 독립DP 5개 확보) 페인빈도×강도와 유통 점수가 상향될 여지가 있어, 재점수화 대상으로 보류하는 것이 완전탈락 처리보다 정확하다.
- **C10** — 온디바이스↔클라우드 하이브리드 라우팅 로직 — [엣지AI][약함, 단일스레드] — HN(2025-08 추정) — **Method D: KILL** — Perplexity AI가 2026-06 Computex에서 동일제품 발표($18-20B 밸류) + Google/Apple OS레벨 내장. 카브아웃: 위 표 참조.

### RAG

**Method D 결과(2026-07-04, raw: `raw/methodd-rag/`, progress: `progress-methodd-rag.md`) — 7 KILL / 1 PASS(RAG 인프라 전반이 초대형자본으로 크라우디드):**
- **C11** — 버전/날짜 인식 하이브리드 검색(메타데이터 필터+BM25+dense) — [RAG][강함] — r/LangChain(72표)+HN(551점) — **Method D: KILL** — Pinecone($138M+)/Weaviate($67.7M)/Glean($7.2B밸류)가 코어기능으로 기본제공. 카브아웃(미검증): point-in-time 버전복원 검색(C13과 개념중복, C13에 흡수).
- **C12** — 의미기반/구조인식 청킹 재설계 툴 — [RAG][강함] — 동일 스레드+HN — **Method D: KILL** — Unstructured.io($65M)/LlamaIndex($27.5M+)가 코어제품으로 판매. 카브아웃(미검증): 버티컬 특화(법률/의료) 청킹.
- **C13** — 문서 staleness 자동감지+재인덱싱 파이프라인 — [RAG][중간] **Method D: PASS**(단독 상품화된 $10M+경쟁사 없음, Glean은 부분기능일 뿐) — r/LangChain(2026-06경)
  - **🚨 Stage 3 딥다이브 결과(2026-07-04, raw: `raw/stage3-c13/stage3-deepdive.md`, progress: `progress-stage3-c13.md`) — 판정: REJECT (밴드 <50), 점수 33/100.** (스코프 대조표는 아래 "Stage 2/3 딥다이브 스코프" 섹션에 이미 opportunity-evaluation.md 전체 항목 Y로 기록되어 있으며, 이 편집은 그 스코프를 그대로 C13에 적용한 결과다 — WTP·유통·경쟁공백·1인개발적합성·타이밍·페인빈도·감점요인·리스크게이트·수요크로스체크·바텀업TAM·과금모델·§8프레임워크 전 항목 아래 표에 반영)
    | 항목(가중치) | 점수(1-10) | 근거 요약 |
    |---|---|---|
    | WTP (25%) | 4 | Ragie($5.5M시드)·Vectorize($3.6M시드)가 "실시간 프레시니스 유지"를 자사 완전관리형 RAG 플랫폼의 헤드라인 기능으로 이미 판매 중($100~500/월). 스탠드얼론 애드온에 대한 독립 WTP 신호는 못 찾음 — 구매자는 애드온이 아니라 플랫폼 전환을 선택할 수 있음 |
    | 유통/PLG (20%) | 5.5 | r/LangChain 87k명 실재(§4A 기준 충족)이나 PLG 자가확산 없음(백엔드 인프라라 최종 산출물에 제품 노출 안 됨), §4D 실패체크리스트 "워크플로우 옆" 항목에 해당 |
    | 경쟁공백 (20%) | 4 | **재확인 핵심 발견**: Method D 문자 판정(단독 $10M+ 경쟁사 없음)은 유지되나, Ragie·Vectorize·CocoIndex 3곳이 이미 "신선도 유지"를 자사 플랫폼에 번들 기능으로 판매 중이라 실질 경쟁공백은 원판정보다 훨씬 좁음. Databricks 소유 기술(Delta Lake)을 쓰는 LiveVectorLake 학술논문(arXiv:2601.05270, 2026-01)까지 존재해 대형 플레이어 흡수 경로 구체화 |
    | 1인개발적합성-구조적모트 (15%) | 4 | opportunity-evaluation.md §1 경고 그대로 해당: RAG 파이프라인 스킬은 양자화/엣지서빙 같은 "좁은 구조적 모트"가 아니라 "넓은/커머디티 스킬"에 가까움 — Ragie/Vectorize/CocoIndex 전부 동일한 범용 RAG 스킬로 이미 구현함. 구조적 모트 주장 근거 없음(솔직 평가) |
    | 타이밍/MRS 데스크프록시 (10%) | 5.9 | 7신호 가중평균(검색트렌드5·펀딩속도4·경쟁밀도5·고객성숙도7·인프라성숙도7·미디어관심5·규제명확성8) — 이미 여러 관리형 플레이어가 움직이기 시작한 borderline 구간. 반증신호: "RAG is dead"(장문맥 LLM이 벡터DB 자체를 대체한다는 2026-04 논쟁, Claude Code가 벡터DB 없이 grep+markdown 인덱스로 동작하는 사례 인용) |
    | 페인빈도×강도 (10%) | 7 | 빈도高(문서는 지속 갱신)×강도高(침묵실패로 오답을 고신뢰도로 서빙, 실제 1.2억벡터 재구축 18시간 장애 사례) — Sweet Spot 배치 타당 |
    | 가중합산(ADD) | — | (4×.25)+(5.5×.20)+(4×.20)+(4×.15)+(5.9×.10)+(7×.10) = 4.79 → ×10 = **47.9** |
    | 감점(SUBTRACT) | −15 | 인프라복잡도(−10, CDC파이프라인·임베딩재계산잡·모니터링 상시운영 부담) + 리스크게이트 파샬힛 반영(−5, 블랙스완②: Databricks/Glean/NVIDIA RAG Blueprint의 엔터프라이즈 세그먼트 로드맵겹침 파샬힛, DIY/LangChain 직접구축 세그먼트는 상대적 insulated — §5A에 따라 자동거부 아닌 차감 처리) |
    | **최종** | **32.9 → 33/100** | **밴드: <50 REJECT** |
    - 리스크게이트: 완전 자동거부(Full hit) 없음, 파샬힛 1건(빅테크 로드맵겹침, 세그먼트 노출 명시함).
    - 수요크로스체크: 부분확인 — G2 Glean 리뷰 1건(약한 정성신호, 독립DP 5개 기준 미달)+구인공고에서 staleness전담 직무 미발견(예산배정 근거 약함)+r/LangChain 다크퍼널만 확인.
    - 바텀업TAM: ICP 5,000~10,000개 기업(⚠️가정) × $150/월 × SOM 1-3%(50~300고객) ≈ 연 $360K ARR — 스몰 프로핏터블 SaaS 수준, 벤처스케일 아님. 탑다운 대조(비화이트리스트, 참고용): RAG시장 전체 $9.86B(2030, MarketsandMarkets 등 3사 수렴치)의 2-3% 가정시 $200-300M — 바텀업과 상충 없음(방향성 정합, 규모 자체는 작음).
    - 갭(1차조사 필요, 비가역): 스탠드얼론 애드온 vs 번들플랫폼 실제 WTP 격차는 데스크 리서치로 확정 불가 — fake-door/concierge 테스트 필요(사용자가 별도 진행 예정 영역).
    - §8: 비-boring vertical(수평 개발자도구, 91%리텐션 보너스 미적용) / TTV>1시간 → Trial모델 적합 / 하이브리드 과금(기본구독+페이지초과) 타당.
- **C14** — 리트리벌 전용 평가 하네스(생성과 분리) — [RAG][중간] — r/LangChain+haystack#8754(2025-01) — **Method D: KILL** — Galileo($68M)/Arize($131M, Microsoft M12투자)가 이미 상용화. 카브아웃(미검증): 순수 IR지표(nDCG/MRR) 전용 하네스(BEIR/RAGAS와도 겹쳐 약함).
- **C15** — RAG 쿼리 복잡도 기반 비용최적화 라우터 — [RAG][강함] — r/LangChain(247표) — **Method D: KILL** — Martian($1.3B밸류 근접)+Portkey(2026-06 Palo Alto Networks 인수). 카브아웃(미검증): 리트리벌 신뢰도점수 기반 라우팅(방어력 약함).
- **C16** — RAG+그래프/구조화데이터 하이브리드 라우팅 — [RAG][중간] — r/LangChain+llama_index#14426(2024-06) — **Method D: KILL** — Neo4j가 GraphRAG를 전략핵심으로 직접추진+Databricks 레퍼런스아키텍처화. 카브아웃(미검증): 벤더중립 멀티그래프DB 라우팅 미들웨어.
- **C17** — 에이전틱 RAG 감사/추적 로깅 레이어(규제산업향) — [RAG][강함, 교차도메인] — r/LangChain(2026-04경) — **Method D: KILL** — Galileo/Arthur AI($63M) 상품화 + Fiddler(2025-01 Apple인수)/Credo AI(AuditBoard인수). 카브아웃(미검증): 리트리벌 프로버넌스 전용 감사로그 — **C29(법무 온프레미스)·C34(AI법률리서치)와 결합 가능성 여전 높음**.
- **C18** — 리랭킹 파이프라인 설계·튜닝 — [RAG][중간] — r/LangChain+HN(jascha_eng) — **Method D: KILL** — Cohere($6.8B밸류)/Voyage AI($28M, Snowflake·Databricks투자)가 API화, LangChain/LlamaIndex가 이미 config로 지원. 카브아웃: C14와 개념중복, 별도 유지 안 함.

### LLM 에이전트

**🚨 Method D 킬게이트 결과 (2026-07-04 실행, WebSearch, raw: `raw/methodd-llm-agents/C19~C23.md`, progress: `progress-methodd-llm-agents.md`) — 5개 전원 KILL.** 아래 각 항목의 "미크라우디드"(C19) 등 최초 소싱 시 태그는 **Method D 실행 전 판단이며, 실제 펀딩 확인 결과와 배치되므로 이 시점부터 무효로 취급**한다(사실은 progress-methodd-llm-agents.md와 raw 파일이 SSOT).

- **C19** — 멀티에이전트 핸드오프 컨텍스트유실 방지 미들웨어 — ~~[LLM에이전트][강함, 독립출처2, 프레임워크2개, 미크라우디드]~~ → **Method D: KILL** — 핸드오프 시 컨텍스트/라우팅 오작동 — langgraph#6064/autogen#7036(둘다 2025-09) — **정정: Mem0($24M Series A 2025-10, AWS Agent SDK 공식 채택)·Letta($10M 시드) 등 $10M+ 펀딩 경쟁사 존재 + LangGraph/CrewAI 코어 프레임워크 내장기능과 로드맵 겹침 → 미크라우디드 아님.** 카브아웃 재검증(2026-07-04) — **KILL**: 핸드오프 실패 포렌식/재현 감사도구 — AgentOps($24M) session replay+time-travel debugging이 이미 핵심상품. raw: `raw/carveout-llm-agents/C19.md`
- **C20** — [범용] 에이전트 정책기반 예산/지출 통제 프록시 — [약함, 동일스레드 1DP] — 스텝수 제한만 있고 정책기반 예산통제 없음 — HN(47301395) — **Method D: KILL** — Portkey(누적 $18M, Series A $15M 2026-02) 정책기반 예산가드레일 핵심상품화. 카브아웃 재검증(2026-07-04) — **KILL**: 수직산업 재무시스템 연동 예산승인 워크플로우 — Basis($100M SeriesB, $1.15B밸류)가 QuickBooks/NetSuite/SAP연동+승인워크플로우 이미 상품화. raw: `raw/carveout-llm-agents/C20.md`
- **C21** — [범용] 에이전트 dev/prod 체크포인터 패리티 검증도구 — [약함, 단일출처] — dev모드에서 체크포인터 설정 무시됨 — langgraph#5790(2025-08) — **Method D: KILL(로드맵 겹침)** — 독립 펀딩경쟁사는 없으나 LangGraph 코어에 `langgraph.checkpoint.conformance` 무료 내장, 이슈 #5790도 LangChain이 직접 대응 중. 카브아웃 재검증(2026-07-04) — **KILL(로드맵겹침)**: 크로스프레임워크 체크포인터 마이그레이션 검증 — AutoGen maintenance mode 전환+Microsoft Agent Framework 1.0(2026-04)이 공식 마이그레이션 툴 제공. raw: `raw/carveout-llm-agents/C21.md`
- **C22** — 에이전트 무한루프 방지 가드레일 — [LLM에이전트][강하나 **크라우디드**, 경쟁 10+개] — 같은 툴콜 반복으로 토큰낭비 — langgraph#6731/crewai#330/autogen#108 + VSCode Marketplace M2 — **Method D: KILL(펀딩액 확정)** — Galileo AI(누적 $68M, Series B $45M 2024-10) "Agent Control" 가드레일 제품 상품화 + OpenAI Agents SDK 코어 guardrail/circuit breaker 내장. 카브아웃 재검증(2026-07-04) — **KILL(로드맵겹침+커머디티화)**: 의미론적 루프탐지·교차에이전트(A→B→A) 탐지 — ping-pong탐지 OSS로 이미 무료구현, Galileo가 semantic similarity 방향으로 이미 로드맵 확장 중. raw: `raw/carveout-llm-agents/C22.md`
- **C23** — 에이전트 관측성/트레이싱 SDK — [LLM에이전트][강하나 **크라우디드**, LangSmith/Langfuse/AgentOps 선점] — 멀티에이전트 실행 추적 불가 — crewai#5817(2026-05)/autogen#2423 — **Method D: KILL(펀딩액 확정, 5개 후보 중 최고 크라우디드)** — LangSmith(LangChain 누적 $260M, $1.25B 밸류)·Arize AI($70M Series C, Microsoft M12·Datadog 투자)·Galileo AI($68M)·AgentOps($24M, Google Ventures·Workday Ventures) 다중 확인. 카브아웃(규제산업 감사로그): 법무결합(C17+C29+C34) 검증에서 PASS(§1, raw/carveout-legal-combo-etorigin/method-d-findings.md). 카브아웃(에어갭/온디바이스 로컬 트레이싱) 재검증(2026-07-04) — **KILL**: LangSmith 자신이 self-hosted/BYOC+EU리전으로 이미 공식 커버, Bifrost/TrueFoundry도 규제산업 전용 게이트웨이 이미 존재. raw: `raw/carveout-llm-agents/C23.md`

**규칙 5-5 상태**: LLM-Agents 클러스터(C19~C23) 카브아웃 5개 재검증 완료(2026-07-04, progress: `progress-carveout-llm-agents.md`) — 전원 KILL(단 C23의 "규제산업 감사로그" 서브각도만 법무결합 트랙에서 PASS로 별도 생존, §1 참조). 이 클러스터는 원본+카브아웃 각도 전부 처리 완료로 닫힘.

### 개발자 도구(마켓플레이스) × 로컬 LLM

**Method D 결과(2026-07-04, raw: `raw/methodd-marketplace/`, progress: `progress-methodd-marketplace.md`) — 4/4 전원 KILL:**
- **C24** — 로컬LLM(Ollama/LM Studio) 연결 안정화 유틸/레이어 — [엣지LLM/양자화][매우강함, 독립DP 12+] — Continue/RooCode/CodeGPT/Cody 리뷰(2025-04~2026-07) — **Method D: KILL** — Cline($32M)+Cursor($60B 인수설) 초대형자본 통합 + **GitHub Copilot이 2026-03 Ollama 네이티브통합 정식출시**(VS Code 공식문서가 빌트인 프로바이더 deprecated 명시). 카브아웃: 위 표 참조.
- **C25** — [범용] 에이전트 채팅 프리징 방지/안정성 레이어 — [중간] — VSCode리뷰(2026-04~06) — **Method D: KILL** — Cline($32M)이 이 문제를 자기제품 내부에서 자체 대응 중. 카브아웃: 위 표 참조.
- **C26** — [범용] 멀티프로바이더 어댑터(벤더락인 해소) — [중간] — Cline 리뷰(2026-05~06) — **Method D: KILL** — OpenRouter($40M,$500M밸류)/LiteLLM(47만+다운로드) + **Copilot BYOK 2026GA**(Azure/Anthropic/Gemini/OpenAI/로컬 네이티브전환). 카브아웃: 위 표 참조.
- **C27** — 로컬모델 autocomplete 컨텍스트 품질 개선 — [RAG/엣지LLM][중간] — Codeium/Windsurf 리뷰 — **Method D: KILL** — Tabnine($102M)/Codeium(팀 Google DeepMind $2.4B 인수)/Supermaven(Cursor 인수). 카브아웃(미검증, **중요**): 에어갭/규제산업 특화 로컬 컨텍스트 도구 — **C28 트랙과 통합검토 필요**.

### 에어갭/규제산업
- **C28** — "진짜 제로 아웃바운드" 에어갭 배포 검증기/egress 감시도구 — [엣지서빙/온프레미스][강함, 독립출처2+벤더참고] — "에어갭"이라면서 텔레메트리로 몰래 통신 — ollama#11632(2025-08)/#696
- **C29** — 법무업계향 온프레미스 LLM 배포(변호사-의뢰인 특권 보호) — [엣지서빙][강함, 법원판례2+다수 로펌 client alert 교차확인, 규칙4-2-4 예외 적용] — 클라우드AI 사용 시 특권상실 판례 — **정정(2026-07-04 재검증, raw: `raw/air-gapped/legal-privilege-court-cases-reverify.md`)**: ①*US v. Heppner*, No.25-cr-00503(JSR), SDNY, Judge Rakoff, 구두판결 2026-02-10/서면의견 2026-02-17 — 인용 정확, 15개+ 로펌 교차확인. ②영국 판례는 원래 인용된 사건명·날짜가 부정확했음 — **정정된 정확한 인용: *R (Munir) v Secretary of State for the Home Department (AI hallucinations; supervision; Hamid) [2026] UKUT 81 (IAC)*, 판결확정 2025-11-17**("Hamid"는 당사자명이 아니라 Upper Tribunal 변호사감독관할 표기, "2026-04"는 판결일이 아니라 로펌 client alert 확산 시점이었음). 법리 취지("공개AI에 기밀문서 업로드 시 특권상실")는 원문 인용까지 재확인되어 C29 논지 자체는 유효 — **C17(RAG 감사로깅)과 결합 가능**
- **C30** — 정부/국방 에어갭 엔클레이브 파인튜닝 서비스 — [엣지서빙/양자화][강함(1차증거)이나 ⚠️인력수요≠제품수요 주의] — RFI+실채용공고 2건에 에어갭 요건 명시 — SAM.gov RFI(2026-01)/ClearanceJobs
- **C31** — [범용/약함] 저비용·단기간 에어갭 배포 대안 — [약함, 벤더편향 단일출처] — 대형벤더 배포 6~18개월/$5M+ — iternal.ai(단독, 미검증)
- **C32** — [범용/약함] 헬스케어 인하우스 온프레미스 LLM 전환 지원 — [약함, 벤더편향] — SaaS→인하우스 전환 흐름 — healthcare.digital/ibl.ai(벤더)

**Method D 킬게이트 결과 (C28-C32, 2026-07-04, WebSearch만, 상세근거는 raw/methodd-air-gapped/C2X.md 참조, 진행상황은 progress-methodd-air-gapped.md 참조):**
- C28 → **KILL** (이 각도: 에어갭 egress 모니터링 SaaS) — CalypsoAI($40M+, F5 $180M 인수 2025-09)/HiddenLayer($50M SeriesA)/Protect AI(Palo Alto Networks 인수) — 카브아웃(1회성 zero-egress 컴플라이언스 인증 서비스) 플래그, 미검증(N)
- C29 → **PASS** (이 각도: 법무 온프레미스 배포) — Harvey($11B)/Legora($5.6B) 모두 클라우드 SaaS, 온프레미스 특화 경쟁사·빅테크 로드맵 겹침 미확인. 갭: Harvey/Legora가 향후 온프레미스 확장할 로드맵 리스크 존재
- C30 → **KILL** (국방/연방 전체) — Ask Sage($17M)/Vannevar Labs($75M, DIU $99M계약)/Scale AI(Thunderforge)/Palantir + DIU 조달채널 장악 — 카브아웃(주/지방정부·SMB방산)은 C31로 흡수, 별도 유지 안 함
- C31 → **KILL** — AirgapAI(Iternal Technologies)가 동일 포지셔닝 이미 존재, Intel 공식 파트너 게재(builders.intel.com)+Dell/AWS 파트너 = 빅테크 로드맵 겹침 — 카브아웃(수직 turnkey 패키지) 겹침위험 높아 N처리
- C32 → **PASS** — Hathr AI(클라우드, 펀딩미확인)/John Snow Labs(온프레미스 역량 있으나 무펀딩 부트스트랩)/Microsoft·AWS·Google 전부 클라우드 로드맵 — 갭: John Snow Labs는 펀딩 기준은 피하나 기능적 대체재로서 반증신호 남김
  - **🚨 Stage3 딥다이브(2026-07-04) 완료 — 원 PASS 판정 뒤집힘.** 기존 스코프 대조표(179~197행/230~244행, 규칙6-3 "2-1")를 그대로 적용: WTP(Y)·ODI(Y)·유통(Y)·경쟁공백(Y, 재확인 결과 하향)·1인개발적합성(Y)·타이밍/MRS(Y)·페인빈도(Y)·감점요인(Y)·리스크게이트(Y)·수요크로스체크(Y)·바텀업TAM(Y)·§8과금모델프레임워크(Y). AirgapAI(Iternal Technologies — C31 킬게이트에서 이미 확인된 Intel/Dell 공식파트너 경쟁사)가 헬스케어 전용 온프레미스 제품(iternal.ai/ai-for-healthcare-hipaa, 2800+ 워크플로우, $697/user)을 이미 출시했음이 신규 확인됨 — 원 Method D 스윕(Hathr/JSL/MS·AWS·Google만 확인)이 이 경쟁사를 놓쳤다. Deloitte($1B 헬스케어AI 이니셔티브, "온프레미스+클라우드하이브리드 SLM" Research Engineer 채용공고로 확인)도 동일 각도에서 신규 발견됨. 상세 스코어링은 아래 "Stage3 딥다이브 결과 — C32" 섹션 참조. **최종 판정: REJECT(가중합산 34.5 − 감점30 = 4.5/100).**

### ET 기원 (Entry A) — 산업 무관 일반 스윕

**Method D 결과(2026-07-04, raw: `raw/methodd-et-origin/`, progress: `progress-methodd-et-origin.md`) — 4/4 전원 KILL:**
- **C33** — [범용] Enterprise Knowledge Graph — [약함] — ET MetaTrends B2B — **Method D: KILL** — Neo4j($325M Series F,$2B+밸류)+Microsoft Fabric IQ Ontology/Google/Palantir Foundry 3파전(2026). 카브아웃: 위 표 참조.
- **C34** — Ai 법률리서치/AI Attorneys — [LLM에이전트/RAG][중간] — ET MetaTrends AI섹션 — **Method D: KILL** — Harvey AI($1B누적,$11B밸류)+Legora($816M누적,$5.55B밸류) "Billion-Dollar Legal AI Arms Race". 카브아웃(미검증, **중요**): 소형로펌·솔로변호사향 협소분야 저가도구 — **C29(법무 온프레미스 특권보호)와 강한 결합 가능성**.
- **C35** — [범용] Construction SaaS — [중간] — ET PassB(Business/Productivity/Industry/SupplyChain) — **Method D: KILL** — BuildOps($127M,$1B유니콘)+Trunk Tools($40M+). 카브아웃: 위 표 참조.
- **C36** — Federated Learning / Edge AI 툴체인 — [엣지AI][중간] — ET MetaTrends AI섹션 — **Method D: KILL** — Flower Labs($20M)+Owkin($354M+,$1B유니콘) + **NVIDIA FLARE+Meta ExecuTorch 공동 모바일FL 추진**(2025-04). 카브아웃: 위 표 참조.

**제외(스킬적합도 낮아 후보 목록에서 생략, 근거 있음)**: Android AICore 저장공간 급증(Google 시스템 앱 이슈, 인디해커가 풀 수 없음), Marketplace M5(강제계정/다크패턴 과금 — 일반 UX, 니치스킬 무관), M7(로그인 깨짐 — 일반), M9(문서 최신화 — 일반), M10(가격정책 변경 반발 — 오래된 일회성 이벤트). Chrome Web Store 재조사에서 발견된 Thunderbit 다크패턴과금(5건 독립확인)도 동일 사유로 후보 미등록(스킬도메인 무관) — gaps.md/raw 참조용으로만 보존.

---

## 🏁 최종 생존 후보 (Phase 4 완료, 2026-07-04) — 원본 36개 + 카브아웃 재검증 종합

Method D(Phase 3) + 카브아웃 재검증(Phase 4, 트랙1)을 모두 거쳐 최종적으로 살아남은 후보 **13개**. "샷건" 목적상 이 13개가 실제 다음 단계(Stage 2 Mid-dive → 실제 실행) 대상이다.

| # | 후보명 | 유래 | 근거강도 | 남은 갭/주의사항 |
|---|---|---|---|---|
| 1 | 하드웨어별 VRAM/양자화 레벨 자동 프로파일링+추천 도구 | C02 | 강함(Method D) → **Stage3 REJECT(25.8/100, 6개 차원 개별점수 재구성판 — 원래 39.0에서 규칙4 결함시정으로 하향, 판정방향 동일)** | 기존 스코프 대조표(179~197행) 적용 결과: WTP·유통·1인개발적합성·타이밍·리스크게이트·과금모델 전항목 검토 완료(위 C02 항목 참조) — 무료 경쟁계산기 10개+ 존재로 WTP 낮음+Vitamin Zone+구조적 모트 아님 확인 — **다음 단계(실제 실행) 제외 권고**. 상세: `raw/stage3-c02/research-notes.md`, 점수재구성: `raw/phase7-fix/c02-score-reconstruction.md` 참조 |
| 2 | llama.cpp Metal/백엔드 성능회귀 자동 벤치마크·알림 | C03 | 강함 | **딥다이브 완료(2026-07-04): 54/100, HOLD 밴드** — 스코프 대조표(위 §Stage 2/3 딥다이브 스코프 대조표) 그대로 적용, WTP·유통·경쟁공백·1인개발적합성·타이밍·페인빈도·감점요인·리스크게이트·수요크로스체크·바텀업TAM·과금(§8) 전항목 반영 완료. ET 교차검증 자체가 안 됨(미확인, 조기탈락 근거 아님). 리스크게이트 §5D: llama.cpp 자체 CI(johannesgaessler 개인페이지)가 공식화되면 "master 회귀 탐지"라는 넓은 각도는 침식되나, "내 정확한 하드웨어/빌드조합 개인알림"이라는 좁은 카브아웃은 core CI가 구조적으로 못 덮음 — 이 카브아웃으로 피벗 필요. 세부: `raw/stage3-c03/websearch-findings.md`, `progress-stage3-c03.md` |
| 3 | 모바일 양자화 실가속 검증 벤치마크 | C04 | 약함(독립DP 2+학술배경, 여전히 5개 미달) | **딥다이브 완료(2026-07-04): 22/100, REJECT.** 상세: 아래 §Stage3 딥다이브 결과(C04·C05) |
| 4 | 신규 모델 아키텍처 day-1 GGUF 변환/양자화 자동화 | C05 | 중간(Ollama펀딩갭 해소, Fireworks AI 신규 인접크라우딩 발견) | **딥다이브 완료(2026-07-04): 38/100, REJECT(50 임계치 바로 아래).** 상세: 아래 §Stage3 딥다이브 결과(C04·C05) |
| 5 | 안전한 양자화 프리셋 검증 도구(스케일값 사전검증) | C08 | 중간 | Neural Magic/OctoML 제품라인 흡수위험 Stage2서 재확인 |
| 6 | 안드로이드 OEM 백그라운드킬 회피+체크포인트 재개형 추론 SDK | C09 | 중간 | ET 교차검증 미확인, 실제 개발자고통 반복도 Stage2서 확인 필요 |
| 7 | 문서 staleness 자동감지+재인덱싱 파이프라인(RAG) | C13 | 중간 → **딥다이브 완료(2026-07-04): 33/100, REJECT**. 스코프 대조표(위 "Stage 2/3 딥다이브 스코프" 섹션) 그대로 적용: WTP·유통·경쟁공백·1인개발적합성-구조적모트·타이밍/MRS·페인빈도×강도·감점요인·리스크게이트(§5A 파샬힛)·수요크로스체크·바텀업TAM·§8과금모델 전항목 반영 완료 | ET 교차검증 미확인(도구한계)이었으나 경쟁공백 재조사 결과 Ragie($5.5M시드)·Vectorize($3.6M시드)·CocoIndex가 이미 '신선도유지'를 번들기능으로 판매 중임을 확인, 솔로빌더모트도 넓은/커머디티 스킬로 재평가 — 상세: raw/stage3-c13/stage3-deepdive.md |
| 8 | 서드파티 LLM API 독립 양자화 검증기(참조모델 비교) | C01-카브아웃 | 강함(단, 학술단계) → **딥다이브 완료(2026-07-04): 53/100, HOLD**. 스코프 대조표(179~197행) 그대로 적용: WTP·유통·경쟁공백·1인개발적합성-구조적모트·타이밍/MRS·페인빈도×강도·감점요인(인프라복잡도)·리스크게이트(§5A~5D)·수요크로스체크·바텀업TAM·§8과금모델 전항목 반영 완료. 타이밍갭(학술관심=임박상용화 반대신호) **재평가 결과 확정**: MRS 7신호 데스크프록시 ≈3.2/10(too-early). 페인빈도×강도는 독립DP 7개(당초 예상보다 많음, r/LocalLLaMA+Google개발자포럼+OpenAI다운그레이드보도+CISPA연구+PLOS One논문+Karvonen/arXiv+Kaspersky)로 Sweet Spot 재확인. 리스크: OpenRouter Auto Exacto(2026-03 출시) 자체흡수 위험 파샬힛으로 문서화, 인프라운영부담 랜드마인 -10 반영 | 상세: 아래 §Stage3 딥다이브 결과 #8, raw: `raw/stage3-c01-carveout/deep-dive-findings.md` |
| 9 | **[결합] 소형로펌·솔로변호사 전용 온프레미스 AI법률리서치+감사로그** | C17+C29+C34 | 강함 → **딥다이브 완료(2026-07-04): 50/100, HOLD 경계(50-70 hold, 정확히 하단 경계)** — 스코프 대조표(179~197행) 그대로 적용: WTP·유통·경쟁공백·1인개발적합성-구조적모트·타이밍/MRS·페인빈도×강도·감점요인(인프라복잡도)·리스크게이트(§5A~5D)·수요크로스체크·바텀업TAM·§8과금모델 전항목 반영 완료. Alexi 갭 해소(§0) — 온프레미스 제품은 명시적으로 "large law firms" 전용 분리 확인, 소형펌 니치는 여전히 빈 자리. 단 신규 발견 직접경쟁사 Lean Command(펀딩 미상, 부트스트랩 추정)로 "완전 빈 시장"에서 "무명 소경쟁사 존재"로 하향 | 상세: 아래 §Stage3 딥다이브 결과 #9 |
| 10 | SMB 대상 경량 셀프호스팅 지식그래프 | C33-카브아웃 | 중간 → **Stage3 딥다이브 완료(2026-07-04, WebSearch/WebFetch만, raw: `raw/stage3-c33-carveout/`, progress: `progress-stage3-c33-carveout.md`)** — 기존 스코프 대조표(179~197행, 규칙6-3 "2-1")를 그대로 적용: WTP(Y)·ODI(Y)·유통(Y)·경쟁공백(Y, 재사용)·1인개발적합성-구조적모트(Y, 냉정평가)·타이밍/MRS(Y)·페인빈도×강도(Y)·감점요인(Y)·리스크게이트(Y)·수요크로스체크(Y)·바텀업TAM(Y)·§8과금모델/스프레드시트대체스캔(Y). **결과(정정판, 규칙4 라운드1 인용정정 반영): 22.5/100, REJECT(<50).** | VOC 보강 실패(독립DP 1개뿐, §4-2-4 5개 기준 미달·"조용한 vertical" 예외 미해당 — r/smallbusiness는 원래 활발해 침묵=진짜 무수요 신호), 스프레드시트대체스캔에서 "그래프가 SMB엔 틀린 멘탈모델" 반증신호 확보, **1인개발적합성 냉정평가 결과 3/10(범용 백엔드/데이터엔지니어링, GraphRAG 가교는 오히려 가장 크라우디드한 영역으로 편입)** — 다음 단계 제외 권고. 상세: 아래 §Stage3 딥다이브 결과 — C33-카브아웃 |
| 11 | 국방/제조업IoT 전용 온디바이스 연합학습(금융사기탐지 제외) | C36-카브아웃(좁힘) | 중간 → **Stage3 딥다이브 완료(2026-07-04, WebSearch/WebFetch만, raw: `raw/stage3-c36-carveout/deep-dive-findings.md`, progress: `progress-stage3-c36-carveout.md`)** — 스코프 대조표(위 C36-카브아웃 Stage3 섹션 참조)를 새로 작성해 opportunity-evaluation.md 전체 항목 반영. **결과: ≈10.5/100, REJECT(<50).** | Sherpa.ai($25M+, 국방·제조 명시타깃, 제조업 실사용 케이스스터디) 신규 발견으로 기존 Method D "경쟁사 없음" 판정 뒤집힘 + 1인해커 진입장벽(CMMC/ITAR/SBIR그랜트사이클/엔터프라이즈세일즈) 별도 확인 — 다음 단계 제외 권고 |
| 12 | 헬스케어 인하우스 온프레미스 LLM 전환지원 | C32 | 약함(벤더편향 출처) → **딥다이브 완료(2026-07-04): 4.5/100, REJECT** | AirgapAI(Intel/Dell파트너)+Deloitte($1B이니셔티브) 신규경쟁사 발견으로 원 Method D PASS 뒤집힘. 상세: 아래 §Stage3 딥다이브 결과 — C32 |

**킬 확정(최종, 재도전 없음)**: C01(원본각도)·C06·C07·C10·C11~C18(RAG 7개)·C19~C23(에이전트 전원+카브아웃 전원)·C24~C28·C30·C31·C33(원본각도)·C34(원본각도)·C35(원본+카브아웃)·C36(금융사기탐지 서브버티컬 + 국방/제조IoT 카브아웃, Stage3 딥다이브 REJECT 2026-07-04로 확정, 전체 각도 킬).

**🚨 규칙4 적대적 검증 라운드1 결함 기록 (2026-07-04, verification-round1.md, 판정 FAIL)**:
1. **[치명적 — 조치완료 2026-07-04]** C29(법무 온프레미스) 핵심근거인 미/영 법원판례 2건의 raw 백업 파일이 raw/ 트리에서 실종 확인됨 — 출처 추적 불가 상태였음. 재조사 결과: 미국측(*US v. Heppner*)은 인용 완전 정확 재확인. **영국측은 원 인용의 사건명·날짜가 부정확했음이 드러나 정정함**(정확한 인용: *R (Munir) v SSHD [2026] UKUT 81 (IAC)*, 판결확정 2025-11-17 — 위 C29 항목에 정정 반영). 법리 취지 자체는 유효 재확인, raw 백업 재생성 완료(`raw/air-gapped/legal-privilege-court-cases-reverify.md`).
2. **[구조적, 재발방지로 처리, 라운드2에서 범위 정정됨]** Method D 킬게이트(규칙6-3)를 클러스터 상세정독보다 나중에 실행함(원래는 Method D를 가장 먼저 실행하고 통과한 것만 정독해야 함, §4-2-11 위반). **라운드2 재검증에서 위반 범위가 애초 기록(Marketplace/RAG만)보다 넓었음이 확인됨 — 실제로는 Edge-Quant·Android·LLM-Agents·Air-gapped를 포함한 전체 7개 클러스터에서 동일 패턴(소싱 정독 → Method D는 나중)이었다.** 이미 지난 일이라 소급수정 불가하나, 그 결과 다수 클러스터(Marketplace 4/4·RAG 7/8·LLM-Agents 5/5 등)가 사후 킬돼 시간이 낭비됐음을 투명하게 기록한다 — 이 결함이 최종 킬/PASS 판정 자체의 타당성을 훼손하지는 않는다(Method D는 실행 순서와 무관하게 그 자체로 독립적으로 유효한 검사). 향후 세션에서는 **모든 클러스터에 대해** Method D를 반드시 상세정독 전에 실행할 것.

**재료 추적표 추가행 (Phase 4)**:
| 이 단계에서 수집한 재료 | 개수 | 다음 단계에 실제로 넘겼나? | 사유 |
|---|---|---|---|
| 카브아웃 재검증(트랙1, 4개 버킷) | 20개 카브아웃+2개 결합아이디어 | Y | 위 표에 전부 반영, PASS 4개가 최종후보에 편입 |
| gaps.md browsermcp 재조사(CWS, r/AI_Agents) | 2건 | Y(부분) | 둘 다 성공했으나 CWS(Thunderbit)는 스킬무관으로 후보 미등록, r/AI_Agents는 벤더제외 후 신호 미달로 LLM-Agents 킬 판정 유지 |
| ET gaps 재확인(Solar Integration, Expertise-as-a-Service) | 2건 | N(종결) | 실제 카드클릭 재확인해도 ET 서버 자체 404 확정 — 대체출처 없이 종결 |
| ET Meta Trends Beauty/DTC 칩 개별확보 | 26개(13+13) | N(스킬도메인 무관) | 확보는 했으나 뷰티/DTC라 우리 후보 도메인과 무관, 참고용 raw만 보존 |
| ET 9개 PASS후보 교차검증 | 9개 | Y | 6개 부분확인, 3개(C03/C09/C13) ET 데이터커버리지 한계로 미확인 — 조기탈락 근거로 사용 금지, 최종후보 목록에 그대로 유지 |

---

## Stage 2/3 딥다이브 스코프 (Phase 7, 2026-07-04 착수) — 스코프 대조표 (규칙6-3 "2-1")

opportunity-evaluation.md를 재확인(Read)하고 아래처럼 대조했다. 12개 최종 생존 후보 전체에 이 스코프를 동일하게 적용한다. 테스트키트/랜딩페이지(1차 조사, §6 하단 "수요검증 사다리")는 사용자가 직접 진행할 예정이라 **이번 스코프에서 명시적으로 제외**한다 — 그 외 전부 포함.

| 루브릭 항목 (opportunity-evaluation.md 출처) | 이번 스코프에 포함? | 사유/방법 |
|---|---|---|
| WTP (§1, 25%) | Y | 경쟁사 유료플랜 존재+가격 데스크확인, 커머셜/트랜잭셔널 검색의도 태깅 |
| ODI 언더서비스 (§2A) | Y | Importance+max(Importance-Satisfaction,0) 정성 추정 |
| 유통/Distribution + PLG (§1 20%, §4) | Y | §4A 방식대로 "이미 모여있는 오디언스(1만명+ 커뮤니티/뉴스레터/PH성공사례)"가 실존하는지 확인, §4C PLG 자가확산 테스트, §4D 실패체크리스트(9달러함정 등) 대조. **채널 자체를 만들거나 랜딩페이지를 올리는 건 아님 — "닿을 수 있는 곳이 존재하는가"만 조사** |
| 경쟁공백 (§1, 20%) | Y | Method D(Phase3)+카브아웃 재검증(Phase4)에서 이미 확보 — 재사용, 신규조사 최소화 |
| 1인개발적합성 — 구조적 모트 명시 (§1, 15%) | Y | "아무나 만들 수 있음"이 아니라 사용자의 어떤 니치 스킬(양자화/엣지서빙/RAG/에이전트/안드로이드)이 왜 클라우드 경쟁사가 구조적으로 못 따라오는 모트인지 후보별로 명시. 지원부담·인프라복잡도 감점요인도 이 항목에서 같이 판단 |
| 타이밍/T-Score 또는 MRS 데스크프록시 (§1, §3) | Y | §3 MRS 7개 신호(검색트렌드/펀딩속도/경쟁밀도/고객성숙도/인프라성숙도/미디어관심/규제명확성)를 데스크로 1~10점 추정 — full T-Score는 CAC데이터 없어 불가하므로 MRS 자체를 타이밍 신호로 사용(§3 명시된 desk proxy 방식) |
| 페인빈도×강도 (§1, §2B) | Y | 이미 확보된 DP들을 §2B 매트릭스(Sweet Spot/Hair-on-Fire/Vitamin/Dead Zone)에 배치 |
| 감점요인: 지원부담·인프라복잡도·니치협소 (§1) | Y | 1인개발적합성 항목과 함께 판단, 니치협소는 바텀업TAM과 연계(§2 SOM 테스트) |
| 리스크게이트 전체 (§5: 블랙스완5항목·API의존성·규제분류·방어력) | Y | 블랙스완 중 항목1·2(플랫폼의존·빅테크겹침)는 Method D로 일부 확인됨 — 이번엔 항목3·4·5(EU AI Act·마진리스크·모델폐기위험)와 §5B API의존성 스코어, §5C 규제분류, §5D 모트/방어력 로드맵까지 추가 확인 |
| 수요크로스체크 (§6: G2/Capterra·구인공고·다크퍼널) | Y | Phase1 소싱에서 일부 채널(구인공고 등)은 이미 확보 — 후보별로 부족한 채널 보강 |
| 바텀업TAM + top-down 15%대조, 화이트리스트 출처 (§7) | Y | 가격×ICP수×구매빈도 데스크추정, Statista/IBISWorld/Crunchbase/Gartner/SEC10-K만 신뢰, report-mill 단독출처 금지 |
| §8 딥다이브전용 프레임워크(과금모델·프리미엄vs트라이얼 등) | Y | TTV(가치체감시간) 기반 프리미엄vs트라이얼 판단, 과금모델(구독/1회성/사용량기반) 스케치, 스프레드시트대체스캔·버티컬선택(boring vertical) 관점도 적용 |
| 수요검증 사다리 (§6 하단: fake-door/concierge/Mom Test) | **N — 의도적 제외** | 사용자가 직접 진행 예정(1차 조사, 데스크리서치 범위 밖) |

## Phase 7 딥다이브 대상 12개 후보
1. C02(VRAM/양자화 프로파일링) 2. C03(llama.cpp 벤치마크) 3. C04(모바일양자화벤치마크) 4. C05(day-1 GGUF자동화) 5. C08(양자화프리셋검증) 6. C09(안드로이드OEM백그라운드킬회피) 7. C13(RAG staleness) 8. C01-카브아웃(독립양자화검증) 9. 법무결합(C17+C29+C34) 10. C33-카브아웃(SMB경량KG) 11. C36-카브아웃(국방/제조IoT온디바이스FL) 12. C32(헬스케어온프레미스)

---

## Stage3 딥다이브 결과 — C04·C05 (2026-07-04)

도구: WebSearch/WebFetch만 사용. 근거 raw: `raw/stage3-c04-c05/research-notes.md`, progress: `progress-stage3-c04-c05.md`.

### C04 — 모바일 양자화 실가속 검증 벤치마크

**근거 재확인(솔직 평가, 인위적 상향 없음)**: 원 DP(executorch#13502, 2025-08, 오래됨)에 더해 PyTorch Forums 별도 스레드 1건(다른 발언자·다른 맥락) 확보 — **독립DP 2개**로 소폭 보강. arXiv 2202.06512가 "양자화 가속비 0.8×~3.0×, 일부 모델은 FP32보다 느림"을 학술적으로 뒷받침하나 이는 §4-2-4 커뮤니티 자발적 DP가 아니라 배경 근거일 뿐. **총 독립DP 2개, §4-2-4 기준(5개) 크게 미달 — "약함" 유지.**

| 차원 | 가중치 | 점수(1-10) | 근거 |
|---|---|---|---|
| WTP | 25% | 3 | Geekbench AI Pro $99 일회성으로 표준벤치마크 WTP는 존재하나, "내 커스텀 양자화 모델 검증"이라는 정확한 워크플로우에 대한 지불의사 증거 없음. 페인 빈도 낮아 구독보다 일회성 툴 성격 |
| 경쟁공백 | 20% | 5 | 정확히 이 워크플로우(자기모델 양자화 전후 자동검증+CI연동)를 파는 $10M+ 경쟁사 없음(Method D PASS 유지)이나 Geekbench AI/AI-Benchmark.com이 인접 기능으로 언제든 확장 가능한 낮은 진입장벽 |
| 유통 | 20% | 5 | r/LocalLLaMA(766k) 존재하나 이 페인(MobileNet_v2 등 비전모델 CNN 양자화)은 LLM 특화 커뮤니티와 스코프 부분 불일치 — XDA/TFLite포럼 등 실제 청중 규모 미검증 |
| 1인개발적합성(구조적모트) | 15% | 5 | 양자화 스킬 직접 활용되나, 다기기 하드웨어 실측에는 물리 디바이스랩(또는 클라우드 디바이스팜 비용) 필요 — 인프라 부담이 모트를 상쇄 |
| 타이밍/MRS | 10% | 4 | 인접 툴체인(Neural Magic/OctoML)이 이미 인수·정리된 단계 — 시장이 "초기"보다 "일부 소화·재편" 국면일 가능성 |
| 페인빈도×강도 | 10% | 3 | Vitamin Zone(가끔 확인, 급하지 않음) — Sweet Spot 아님, 구독모델 부적합 |

가중합 = 3×.25+5×.20+5×.20+5×.15+4×.10+3×.10 = 4.20 → **42/100**
감점: 니치협소(바텀업 TAM 얇음) −10, 인프라복잡도(디바이스랩 필요) −10 → **최종 22/100 — REJECT**

**리스크게이트**: 블랙스완 직접히트 없음(Android Studio Profiler/Xcode Instruments가 유사기능 무료 내장할 잠재리스크만 기록). API의존성 낮음(로컬 처리). 규제 최소. 방어력(§5D) 약함 — 기능 클론 용이, 데이터축적형 모트 설계 어려움.

**수요크로스체크(§6)**: 구인공고(Qualcomm/Sarvam 등 양자화 전문인력 채용) 확인되나 ⚠️인력수요≠제품수요(C30과 동일 주의). G2/Capterra류 리뷰 신호 없음(카테고리 자체가 없음).

**바텀업TAM**: 화이트리스트 출처로 정밀 산정 불가 — Coherent Market Insights의 On-Device AI $33B(2026) 수치는 §7 화이트리스트 미달(report-mill류) 출처라 방향성 참고로만 사용, TAM 단독근거로 사용하지 않음. r/LocalLLaMA 등 커뮤니티 규모를 프록시로 어림잡아도 니치 세그먼트(모바일 비전/양자화 엔지니어) 유료전환 500~2,000명 × $29~49 1회성 ≈ $15K~$100K 수준 — 얇음.

**§8**: TTV 짧음(수분 내 결과 확인) → Freemium/1회성 구매 적합, 구독 부적합. "Boring vertical" 관점 낮음(범용 개발자 도구 성격).

**최종 판정: 22/100 — REJECT.** 사용자가 지시한 대로 근거 약함을 그대로 반영해 점수를 낮게 유지함(인위적 상향 없음).

---

### C05 — 신규 모델 아키텍처 day-1 GGUF 변환/양자화 자동화

**갭 해소**: Ollama 누적 펀딩 **$500K~$625K**(Series A급 라운드 확인 안 됨, Crunchbase/Signalbase 교차확인) — $10M 미달 재확인, Method D PASS 유지. Unsloth도 $500K(YC) 재확인.

**🚨 신규 발견(이번 딥다이브에서 처음 확인)**: **Fireworks AI**가 "day-zero model support"를 핵심 마케팅 차별화로 내세우며 누적 $327M+ 펀딩(2026-05 기준 $15B 밸류 신규라운드 협상 중, ARR $315M/+416%YoY)을 확보한 상태 — C05와 **동일한 페인포인트("신규모델 빨리 쓰고싶다")를 겨냥**하나 **세그먼트가 상이**(Fireworks=클라우드 호스팅 API, C05=로컬 셀프호스팅 GGUF). §5A 기준 **부분히트**로 분류 — 로컬/셀프호스팅 서브세그먼트로 명확히 좁혀 진행해야 함(카브아웃 확정).

**WTP 핵심 리스크(신규 확인)**: 신규 아키텍처 GGUF 변환은 현재 Bartowski/mradermacher/Unsloth 등 **무료 자원봉사 커뮤니티**가 평판 인센티브로 수행 중 + HuggingFace 공식 무료 툴(`gguf-my-repo`) 존재 — 개인/취미 세그먼트 WTP가 구조적으로 낮음. B2B(온프레미스 규제산업의 "빠른 신규모델 지원 SLA" 니즈)로 좁히면 가능성 있으나 **지불의사 데스크 근거 확보 못함(⚠️가정 태그 유지, 갭)**.

| 차원 | 가중치 | 점수(1-10) | 근거 |
|---|---|---|---|
| WTP | 25% | 4 | 무료커뮤니티 대체재가 이미 강력 — 개인세그먼트 WTP 약함, B2B SLA각도는 미검증 가정 |
| 경쟁공백 | 20% | 4 | 로컬 셀프호스팅 자동화 자체엔 직접경쟁 없으나 Fireworks AI(부분히트)로 인접 페인이 크라우디드해지는 중 + llama.cpp 자체가 신규아키텍처 추가절차를 이미 문서화/표준화(discussions#16770) 중이라 자동화 여지 축소 추세 |
| 유통 | 20% | 6 | r/LocalLLaMA(766k)가 원 소싱 채널과 정확히 일치 — C04보다 스코프 일치도 높음 |
| 1인개발적합성(구조적모트) | 15% | 5 | 양자화+파인튜닝 스킬 직접 활용되나 무료 자원봉사 대체재가 이미 품질 좋아 유료화 차별점이 "속도/SLA"뿐 — 모트 얇음 |
| 타이밍/MRS | 10% | 6 | SSM/하이브리드 신규 아키텍처 출시 빈도 증가 추세(미디어관심 중간이상), 단 인프라성숙도(추가절차 표준화)가 진입장벽을 낮추는 동시에 차별화도 낮춤 |
| 페인빈도×강도 | 10% | 4 | Hair-on-Fire 패턴(신규모델 출시 시 급함, 평소엔 조용) — 원 DP(442표)가 강한 공명 보여주나 개인 세그먼트 예산권한 약함 |

가중합 = 4×.25+4×.20+6×.20+5×.15+6×.10+4×.10 = 4.75 → **47.5/100**
감점: 니치협소/구독모델 부적합(일회성·서비스형이 더 맞음, 구독 프레임 자체가 TAM 축소) −10 → **최종 37.5/100(반올림 38) — REJECT(hold 임계치 50 바로 아래)**

**리스크게이트**: §5A 부분히트(Fireworks AI, 클라우드레이어 — 로컬세그먼트는 미충돌, 카브아웃 필요). llama.cpp 단일 프로젝트 의존(플랫폼의존 리스크 부분적). API의존성 낮음. 규제 최소(단 B2B 규제산업 각도를 취할 경우 해당산업 규제부담 간접적용). 방어력(§5D): 변환레시피 데이터 누적형 모트 가능성 있으나 무료대체재가 이미 강해 상쇄.

**수요크로스체크(§6)**: 다크퍼널(r/LocalLLaMA 442표 원 DP)은 강하나 동일스레드 1개라 §4-2-5상 독립DP 1개로만 카운트. G2/Capterra류 해당 카테고리 없음(전부 무료 OSS 생태계).

**바텀업TAM**: B2B SLA 가정 시 — **[정정, 라운드4] "온프레미스 배포 규제산업 조직 수백 곳"은 산출근거 없이 서술된 수치였음이 확인됨.** 상위 모집단(미국 은행 ~4,000곳대·병원 ~6,000곳·CMMC L2 대상 방산업체 ~80,000개사 중 인증완료 <2%)은 desk로 확인되나, 그중 "OSS/GGUF 자체호스팅+day-1 아키텍처 니즈+리테이너 지불의사"를 동시 충족하는 하위비율을 추정할 근거 데이터가 없어 "수백 곳"이라는 구체 수치는 ⚠️가정·산출방법 미확정 상태로 유지(1차 조사 필요, 상세: `raw/product-spec-c05/SPEC-DRAFT.md` §7-3). × $500~2,000/월 리테이너 ≈ 연 $150K~$2.4M(⚠️가정, 지불의사 미검증). 개인세그먼트는 무료대체재 때문에 사실상 TAM 거의 없음.

**§8**: TTV 짧으나(변환은 자동화되면 즉시) 과금은 구독보다 **1회성/사용량기반(모델당 변환요청)** 또는 B2B 리테이너가 더 적합 — "구독" 프레임을 그대로 적용한 게 감점 사유.

**최종 판정: 38/100 — REJECT.** C04보다는 근거가 상대적으로 낫지만(유통 스코프 일치, 타이밍 신호) hold 밴드(50+) 임계치를 넘지 못함. Fireworks AI 신규발견과 무료커뮤니티 WTP 리스크가 핵심 하향 요인.

### 재료 추적표 추가행 (Stage3 C04/C05)
| 이 단계에서 수집한 재료 | 개수 | 다음 단계에 실제로 넘겼나? | 사유 |
|---|---|---|---|
| C04 독립DP 보강 | 2건 | Y | 점수산정에 반영, "약함" 유지 |
| C04 경쟁/인접도구 조사 | 3개 | Y | 경쟁공백 점수 반영 |
| C05 Ollama/Unsloth 펀딩 재확인 | 2개사 | Y | 갭 해소, 최종 판정 반영 |
| C05 Fireworks AI 신규발견 | 1개사 | Y | §5A 부분히트로 반영, 경쟁공백 점수 하향 |
| C05 무료커뮤니티 WTP리스크 | 정성 | Y | WTP 점수 핵심 하향근거 |


---

## 딥다이브 결과 — C03 (llama.cpp Metal/백엔드 성능회귀 자동 벤치마크·알림) — 2026-07-04

**도구 제약**: 이번 라운드는 WebSearch/WebFetch만 사용(사용자 지시로 browsermcp/Playwright 제외). raw 백업: `raw/stage3-c03/websearch-findings.md`. progress: `progress-stage3-c03.md`. 스코프는 위 §Stage 2/3 딥다이브 스코프 대조표(179~197행 부근) 그대로 적용 — WTP·유통·경쟁공백·1인개발적합성·타이밍·페인빈도·감점요인·리스크게이트·수요크로스체크·바텀업TAM·과금(§8) 전항목 반영.

### 1. WTP — 6/10
직접 경쟁사(이 니치 전용 유료툴)는 없음(Method D 재확인). 그러나 **동일 메커니즘(연속벤치마킹+회귀알림)의 유사 카테고리는 실제로 결제가 발생 중**: Bencher(Free/Pro $20/월+사용량, private metrics $0.01/result), CodSpeed(Free/Pro $15/유저/월). 범용 LLM observability는 $79~240/월(Helicone/Galileo)로 더 위 구간. ODI: Importance 9(회귀는 프로덕션 신뢰성 직결) + Satisfaction 2(전용도구 없음, 수동 llama-bench와 메인테이너 개인페이지뿐) → Opportunity=9+max(9-2,0)=16(Ulwick 1-20 스케일, 15+ = 최우수 기회 등급). 감점 이유: 이 좁은 니치의 실제 지불의사층(구매권한 있는 소규모 팀/기업)이 70만 커뮤니티 다수(취미 개발자, 무료기대층)와 겹치지 않아 얇음, 커머셜/트랜잭셔널 검색의도가 아닌 정보성(GitHub 이슈 토론) 의도가 지배적.

### 2. ODI 언더서비스 — 위 WTP 항목에 포함(Opportunity=16, 고기회)

### 3. 유통 — 8/10
GitHub 스타 109,000+(2026-03 10만 돌파, PyTorch·TensorFlow보다 빠른 성장 — aithinkerlab.com, 2026-05). r/LocalLLaMA 68.6만~76.6만 명(subredditstats.com/gummysearch.com) — §4A "1만명+" 기준 압도. 공식 Discord는 없음(GitHub Discussions #250 확인), 커뮤니티는 GitHub Issues/Discussions 중심 — 개발자 도구로서는 오히려 적합한 채널. PLG: 사용자들이 이미 자발적으로 백엔드별 벤치마크 결과를 GitHub Discussion에 공유하는 문화가 상시 존재(#10879/#15021/#15013) — 벤치마크 결과 공유 자체가 툴 브랜딩 노출로 이어지는 자연스러운 자가확산 경로.

### 4. 1인개발적합성 — 구조적 모트 — 8/10
회귀 원인 해석(Metal 커널선택/컴퓨트버퍼 재할당/MoE 라우팅 오버헤드, ROCm 컴파일러 루프언롤링 회귀 등 — raw 근거 §4)은 GGML 백엔드 내부구조를 이해해야 가능 — "코딩 가능"이 아니라 **엣지LLM서빙/양자화라는 명시된 좁은 스킬**이 직접 요구됨. 클라우드 기반 범용 observability 벤더(Datadog/Galileo류)는 사업모델 구조상 온디바이스 백엔드 커널 레벨을 다루지 않음 — 구조적 모트 근거 있음.

### 5. 타이밍 — MRS 데스크프록시 ≈ 5/10 (borderline)
검색트렌드 2(니치, ET 자체 미확인) · 펀딩속도 2(0경쟁사) · 경쟁밀도 2(0~2) · 고객성숙도 9(고도로 기술적인 사용자층, 교육 불필요) · 인프라성숙도 7(llama-bench·GitHub Actions 기존 인프라 위에 구축 가능) · 미디어관심 2(커버리지 거의 없음) · 규제명확성 10(규제 무관, 최소리스크). 가중평균 ≈ 4.95 → **MRS 5, borderline**(4-7 밴드) — "너무 이르지도 늦지도 않았으나 확신 신호 약함".

### 6. 페인빈도×강도 — §2B 매트릭스: Sweet Spot 인접, 7/10
빈도: 반복적 — Metal(#21655,#23752) 외에 ROCm(#20934,#19984, ROCm저장소#4868,#4883)에서도 동일 패턴 확인, 릴리스마다 반복되는 구조적 문제(6개 이상 독립 이슈, 벤더 자기홍보 없음). 강도: 중~상(프로덕션 신뢰성 저해)이나 "hair-on-fire"급 긴급성은 아님(구버전 커밋으로 롤백해 우회 가능) → **높은 빈도 × 중상 강도 = Sweet Spot 인접**(구독형 성립 가능하나 최상급은 아님).

### 7. 감점요인
- **인프라복잡도(−5)**: Metal 벤치마크는 실제 macOS 하드웨어, 백엔드별(CUDA/Vulkan/ROCm) 벤치마크는 실제 GPU가 필요 — 단, Bencher류처럼 자체 베어메탈을 호스팅할 필요 없이 "고객 자신의 CI/하드웨어에서 실행 + 결과만 수집·알림"으로 설계하면 부담 경감 가능(설계선택지, 확정 아님).
- **니치협소(−10)**: 바텀업TAM(§10) 결과 SOM이 얇음 — 아래 참조.
- 지원부담: 낮음~중간(자동화 도구 특성상 경미) — 별도 감점 없음.

### 8. 리스크게이트 (§5)
- **5A 블랙스완**: 5개 항목 전원 정식 히트 없음. 단, "단일 업스트림 프로젝트(llama.cpp) 의존"이라는 부분적 캐리어 리스크는 존재(플랫폼 API 의존은 아니나 유사 구조) — 향후 vLLM/Ollama/MLC 등으로 확장하면 완화 가능, 현재는 파셜 히트로 캡션.
- **5B API의존성**: 낮음. OpenAI/Anthropic류 단일벤더 API 의존 없음. GitHub Actions/자체 CI인프라 의존은 있으나 리스크 등급 낮음.
- **5C 규제분류**: 최소리스크(개발자 도구, 채용/신용/의료 아님).
- **🚨 5D 방어력(사용자 명시 요청 — llama.cpp 자체가 회귀를 고치면 존재이유가 사라지는 리스크)**: **실질적이고 검토 완료.** (a) 회귀 자체가 반복적으로 "고쳐지는" 것은 맞지만(케이스별 픽스), 근본원인은 llama.cpp가 빠르게 반복 커밋되는 구조 자체(raw §5 근거: "매 신규 기능을 머지 당일 받는다"가 프로젝트의 핵심가치) — 회귀가 구조적으로 계속 재발한다는 점은 CodSpeed/Bencher가 일반 소프트웨어에서도 존재이유를 갖는 것과 같은 논리라 이 자체는 치명적이지 않음. (b) **더 심각한 버전의 리스크**: 메인테이너 johannesgaessler의 개인 벤치마크 페이지가 이미 존재하며(raw §5), 이것이 공식 CI로 격상되면 "master 브랜치 회귀 탐지"라는 넓은 각도는 core가 흡수해 무료화할 수 있음 — 이는 §5A의 "파셜 히트"(오디언스 전체가 아니라 특정 각도만 침식) 원칙을 그대로 적용: **core CI는 참조 하드웨어·표준빌드만 커버하므로, 다운스트림 사용자 개개인의 정확한 하드웨어·빌드플래그·서드파티 포크(ollama/LM Studio) 조합까지는 구조적으로 못 덮는다.** → 이 좁은 카브아웃(개인화 알림 + 다운스트림 포크 커버리지)이 남는 한 완전 무효화(auto-reject)는 아니나, "master 회귀를 감시해준다"는 지금의 넓은 제품 앵글은 core 흡수 시 잠식될 파셜 히트로 명시 플래그.

### 9. 수요크로스체크 (§6)
- G2/Capterra: 이 니치 전용 리뷰 카테고리 자체가 없음(너무 좁아 리뷰사이트 분류 안 됨) — 미확인.
- 구인공고: 직접적 "llama.cpp 백엔드 회귀 벤치마킹" 채용공고는 발견 안 됨. llama.cpp/LLaMA 엣지배포 전문 에이전시(Viston "Hire LLaMa Developers")는 존재하나 이는 채용공고가 아니라 에이전시 마케팅페이지라 약한 신호로만 인정.
- 다크퍼널: GitHub Issues/Discussions에서 벤더와 무관한 실사용자의 자발적 회귀 재현 리포트가 6건 이상 독립적으로 확인(§4-2-5 독립DP 기준 충족, 상세는 raw §4).

### 10. 바텀업 TAM
가격 $29/월(Bencher $20+사용량·CodSpeed $15/유저 사이 앵커) × ICP(llama.cpp 기반 프로덕션/준프로덕션 배포 팀, 데스크추정 1,000~3,000개 조직 — 70만 커뮤니티 중 "회사 단위로 신뢰성에 예산을 쓸 수 있는" 필터링) × 유료전환 3~5%(니치 B2B 개발자도구 통상 범위) = 유료조직 30~150개 × $29 ≈ **월 $870~4,350 (연 ~$1만~5.2만)**. Top-down 대조는 이 세분성에서는 신뢰성이 낮아(에지AI 시장 $375~476억 대비 지나치게 작은 슬라이스) 생략 — §7 원칙대로 바텀업 우선, top-down 15% 대조는 갭으로 명시. **SOM이 얇음(니치협소 감점의 근거)** — "hold" 판정과 정합.

### 11. §8 프레임워크
- **과금모델**: 오픈소스 CLI/GitHub Action 무료 배포 + 유료 호스팅 대시보드/알림 구독(Bencher/CodSpeed와 동일 패턴) — 1회성 아님, 구독형이 적합(반복 회귀 감시라는 상시성 때문).
- **프리미엄 vs 트라이얼**: TTV 추정 <1시간(GitHub Action 설치 후 즉시 첫 벤치마크 결과) → **프리미엄 적합**.
- **boring vertical 여부**: 예 — "성능 회귀 감시"는 화려하지 않은 반복적 개발자 인프라 워크플로우, §8 "boring vertical+워크플로우 depth" 유지율 91% 논리에 부합.

### 최종 스코어 (§1 공식)
| 차원 | 점수(1-10) | 가중치 | 가중점수 |
|---|---|---|---|
| WTP | 6 | 25% | 150 |
| 유통(+PLG) | 8 | 20% | 160 |
| 경쟁공백 | 7 | 20% | 140 |
| 1인개발적합성(구조적모트) | 8 | 15% | 120 |
| 타이밍(MRS프록시) | 5 | 10% | 50 |
| 페인빈도×강도 | 7 | 10% | 70 |
| **가중합 (0-100 정규화)** | | | **69** |
| 감점: 인프라복잡도 | | | −5 |
| 감점: 니치협소(바텀업TAM 근거) | | | −10 |
| **최종 점수** | | | **54/100** |

**밴드: 50-70 → HOLD(보류, 추가 검증 1회 필요)**. reject(<50)는 아니나 deep-dive priority(70+)에도 못 미침.

### 갭 (1차조사 필요, 데스크리서치로 못 메움)
- llama.cpp 프로덕션 채택 회사 실명단위 목록 — 구조적 비공개, 원천 불가.
- "회귀 벤치마킹 전담" 채용공고 원문 — browsermcp 재조사(규칙2) 대상으로 다음 세션 이월(이번 라운드는 사용자 지시로 WebSearch/WebFetch만 사용해 browsermcp 시도 자체를 안 함).
- WTP 실측(콘시어지/랜딩페이지 테스트) — 사용자가 직접 진행 예정(스코프에서 의도적 제외).
- Top-down 시장규모 15% 대조 — 세분성이 너무 좁아 신뢰성 있는 top-down 수치 부재, 바텀업 단독 사용.

### 재료 추적표 추가행 (딥다이브 C03)
| 이 단계에서 수집한 재료 | 개수 | 다음 단계에 실제로 넘겼나? | 사유 |
|---|---|---|---|
| WTP 근접치(Bencher/CodSpeed/LLM observability 가격) | 3개 카테고리 | Y | WTP 점수산정 반영 |
| 커뮤니티규모(GitHub stars/r/LocalLLaMA/Discord) | 3개 지표 | Y | 유통 점수산정 반영 |
| ROCm/Vulkan 회귀 독립DP 확장 | 4건(Metal 2건과 합산 6건) | Y | 페인빈도×강도, 수요크로스체크 반영 |
| §5D용 llama.cpp 자체 CI/벤치마크 툴 재확인 | 3개(개인페이지·llama-bench·llama-benchy) | Y | 리스크게이트 5D 핵심근거로 반영 |
| 바텀업TAM 데스크추정(Edge AI 시장 데이터) | 3개 출처(GVR/FBI/Deloitte) | Y | top-down 대조용 참고, 바텀업 단독채택 사유 명시 |


---

## Stage3 딥다이브 결과 — C33-카브아웃 (SMB 대상 경량 셀프호스팅 지식그래프, 2026-07-04)

도구: WebSearch/WebFetch만 사용(browsermcp/Playwright 미사용, 사용자 지시). raw: `raw/stage3-c33-carveout/01-voc.md`, `02-wtp.md`, `03-12-remaining-sections.md`, `gaps.md`. progress: `progress-stage3-c33-carveout.md`(전 12항목 완료 체크).

### 스코프 대조표 적용 (규칙6-3 "2-1", 179~197행 기존 스코프 재사용)
WTP(Y)·ODI언더서비스(Y)·유통+PLG(Y)·경쟁공백(Y, Method D/Phase4 재사용)·1인개발적합성-구조적모트(Y, 냉정평가 지시 반영)·타이밍/MRS데스크프록시(Y)·페인빈도×강도(Y)·감점요인(Y)·리스크게이트 §5A~5D(Y)·수요크로스체크 §6(Y)·바텀업TAM §7(Y)·§8프레임워크(과금모델/TTV/스프레드시트대체스캔/boring vertical)(Y). 수요검증사다리(fake-door 등)는 스코프대조표 원칙대로 의도적 제외.

### VOC 보강 결과 (이번 딥다이브 1순위 과제)
WebSearch 8개 쿼리 변형 + HN 스레드 1건 WebFetch로 GitHub 이슈/Reddit(r/Neo4j, r/dataengineering, r/smallbusiness, r/selfhosted)/포럼을 탐색했으나, **SMB 특화 1차 발언 독립DP는 0건**. 유일하게 확보된 관련 DP는 Memgraph 가격에 대한 HN 스레드 1건(벤더 자기홍보 계정 제외 처리 완료)이며, 이마저 SMB 세그먼트 특정 발언이 아니라 개발자 일반의 "그래프DB가 비싸다"는 불만이다. **총 독립DP 1개 — §4-2-4 5개 기준 대폭 미달.**
- **"조용한 vertical" 예외(§4-2-4 단서) 미해당 판정**: r/smallbusiness(대형 활성 커뮤니티)·r/selfhosted 등은 구조적으로 조용한 성격(기업/규제산업/컴플라이언스 민감)이 아니라 원래 활발하게 발언하는 청중이다. 따라서 이번 침묵은 "원래 조용해서"가 아니라 "실제로 이 페인이 이 세그먼트에 존재하지 않을 가능성이 높다"는 반증 신호에 가깝다 — 예외 적용 불가, 있는 그대로 미달로 기록.
- 구인공고 검색("knowledge graph" at SMB-sized 기업)도 0건 — WebSearch/잡보드 인덱싱 한계일 수 있어 미확정 갭으로 남김.

### 차원별 점수 (1-10) 및 가중합산

| 차원 | 가중치 | 점수 | 근거 |
|---|---|---|---|
| WTP(ODI 포함) | 25% | 3 (정정, 원래 4 → 하향) | **정정(2026-07-04, 규칙4 적대적 검증 라운드1 결함 시정, raw/stage3-c33-carveout/02-wtp.md 정정판 참조)**: 인접 유료재로 "데이터정리"엔 지불의사 실존 확인되나(WinPure Essential 티어 포지셔닝, Senzing 상용SDK), **원 인용의 두 핵심 수치가 출처 재검증에서 문제 확인됨** — (1) WinPure "$999/yr"는 winpure.com 라이브페이지(현재 커스텀견적제로 전환)가 아니라 서드파티 애그리게이터 출처로 격하, (2) Memgraph "$25,000/16GB"는 "2026-07-04 현재가"가 아니라 ~2025-04 HN 공동창업자 댓글(오래됨 태그 필요)이 실제 출처. "SMB용 셀프호스팅 지식그래프" 자체에 대한 검색의도·지불의사 증거는 여전히 전무. Neo4j 가격(라이브 재확인 통과)만 유일하게 신뢰 유지 — 개발자 발언이지 SMB 오너 발언은 아님. 근거 약화로 점수 하향(4→3) |
| 유통+PLG | 20% | 3 | SMB 특화 커뮤니티 부재. 이 툴의 자연스러운 채널(GitHub/HN/개발자커뮤니티)이 실제 구매자(비기술 SMB 오너)에게 닿지 못하는 구조적 채널 불일치 |
| 경쟁공백 | 20% | 6 | Method D 재검증대로 펀딩$10M+ SMB전용 경쟁사는 없음(Memgraph는 범용 그래프DB일 뿐) — 이 항목만 놓고 보면 공백은 실재 |
| 1인개발적합성-구조적모트 | 15% | 3 | **냉정평가 지시 반영, 인위적 상향 없음.** 그래프스키마 설계·엔티티해석·커넥터·UI는 사용자의 니치스킬(양자화/엣지서빙/RAG/에이전트/안드로이드)과 무관한 범용 백엔드/데이터엔지니어링. 유일한 가교인 GraphRAG(KG+RAG 결합)는 RAG스킬과 연결되나, 이는 opportunity-evaluation.md §1의 경고("넓은 스킬=크라우디드 신호") 그대로 Microsoft GraphRAG·flexible-graphrag 등 이미 가장 붐비는 AI 영역으로 편입되는 것이라 모트가 아니라 오히려 반대신호 |
| 타이밍/MRS 데스크프록시 | 10% | 4.5 | 고객성숙도 최저(2/10, 2시간+ 교육 필요), 검색트렌드·미디어관심 모두 약함 — MRS≈4.5/10(약함-경계) |
| 페인빈도×강도 | 10% | 3 | Vitamin Zone에서 Dead Zone에 가까움(그래프 프레이밍 자체가 SMB엔 낮은 빈도·낮은 강도) |

가중합(정정판) = 3×.25 + 3×.20 + 6×.20 + 3×.15 + 4.5×.10 + 3×.10 = 0.75+0.60+1.20+0.45+0.45+0.30 = **3.75 → 37.5/100**(원래 40/100에서 WTP 인용 정정 반영으로 하향, 규칙4 라운드1 피드백 반영)

**감점**: 인프라복잡도+지원부담 랜드마인 **−15** (셀프호스팅 그래프DB를 비기술 SMB 오너에게 파는 구조 자체가 모순 — 오너가 직접 셀프호스팅 못 하면 결국 1인 개발자가 매니지드 운영/지원을 떠안는 구조가 되어 솔로이코노미와 상충).

**최종(정정판): 37.5 − 15 = 22.5/100 — REJECT(<50 밴드).**

### 리스크게이트(§5)
블랙스완 5항목 직접 히트 없음. 단 §5D 방어력 로드맵 실패 — Neo4j/Memgraph가 SMB티어를 몇 달 내 추가할 수 있어 선점 모트가 구조적으로 얇음. API의존성 낮음(자체 그래프엔진). 규제 최소.

### §8 스프레드시트대체스캔 (사용자 지정 핵심 확인 항목)
**확인됨(반증신호로 채택)**: SMB는 현재 이런 데이터연결 페인을 스프레드시트/Airtable/Notion/CRM 내장리포트로 해결 중이라는 데스크 근거 다수 확보 — 그래프 구조 자체가 이 구매자에게 낯선 멘탈모델일 가능성이 높다(대략 데이터소스 8~15개 이상 지점부터 그래프가 스프레드시트보다 유리해지는데, 대다수 SMB는 이 임계 미만).

### 바텀업TAM(§7)
US Census(화이트리스트 출처) 500인 미만 사업체 558만 곳 → 임의 필터(⚠️가정, 비화이트리스트 필터기준)로 28만~84만 곳 추림 → SAM $280만~$4,200만/년 추정. **top-down 15% 대조 실패** — 이 협소 니치를 커버하는 화이트리스트 출처 자체가 없음(§7 의무사항 미충족, 정직하게 갭으로 기록).

### 갭(비데스크 해결 가능 항목 포함)
- VOC 독립DP 1개는 §4-2-4 기준 크게 미달 — browsermcp 재조사(규칙2)가 이번 태스크 범위에서 명시적으로 배제되어 미실행. 다만 "조용한 vertical" 예외가 명확히 미해당(활발한 커뮤니티)이라 browsermcp 재조사로도 결론이 크게 뒤집힐 가능성은 낮다고 판단(정황 근거일 뿐, 확정 아님).
- 구인공고 0건은 인덱싱 한계 vs 실제부재 구분 불가 — 미확정.
- TAM top-down 화이트리스트 대조 불가(니치 자체가 너무 좁아 상위 출처 없음) — 구조적 갭, 데스크로 해소 불가.

### 재료 추적표 추가행 (Stage3 C33-카브아웃)
| 이 단계에서 수집한 재료 | 개수 | 다음 단계에 실제로 넘겼나? | 사유 |
|---|---|---|---|
| VOC 탐색(WebSearch 8쿼리+HN 1건 WebFetch) | 독립DP 1개 확보 | Y | 점수 산정(WTP·페인빈도)에 그대로 반영, 인위적 상향 없음 |
| 인접 WTP 증거(WinPure/Senzing/Neo4j/Memgraph 가격) | 4개사 | Y | WTP 점수 근거로 반영 |
| Census SMB 사업체 수 | 1개 화이트리스트 출처 | Y | 바텀업TAM 반영, top-down 대조는 실패로 명시 |
| 스프레드시트대체스캔 근거 | 정성 | Y | §8 핵심 반증신호로 반영, 최종 REJECT 판정의 핵심 근거 |

**최종 판정(정정판): 22.5/100 — REJECT.** 사용자 지시대로 VOC 얇음과 스킬적합성 약함을 인위적으로 상향하지 않고 그대로 반영함. 다음 단계(실제 실행) 대상에서 제외 권고.

### 🚨 규칙4 적대적 검증 라운드 기록 (C33-카브아웃)

**라운드1 (2026-07-04, 신규 general-purpose 에이전트, fork 아님) — 판정 FAIL.**
- 결함: §4-2-9(출처 추적성)+§4-2-3(근거 최신성) 위반. `02-wtp.md`의 "가장 강한 WTP 근거"로 표기된 WinPure "$999/yr"(winpure.com/plans-pricing, 2026-07-04로 표기)를 라이브 페이지와 직접 재대조한 결과, 해당 페이지는 현재 커스텀 견적제로 전환돼 있어 그 수치를 1차 출처에서 재확인 불가 — 실제로는 서드파티 애그리게이터 출처였음. Memgraph "$25,000/16GB"(memgraph.com/pricing, 2026-07-04로 표기)도 라이브 재확인 불가 — 실제 출처는 ~2025-04 HN 공동창업자 댓글로, "현재가"가 아니라 오래됨 태그가 필요했음.
- 검증자가 확인한 잘된 점(참고): VOC 독립DP 1개 정직 보고+"조용한 vertical" 예외 정확히 기각, 데이터독립성(동일스레드 3명→1DP, 벤더제외) 정확, 1인개발적합성 3/10 인위적 상향 없음(GraphRAG=크라우디드 반대신호로 정확히 해석), 스프레드시트대체스캔으로 반증신호 능동 확보, 규칙5 백업/progress 정상.
- 조치(2026-07-04): `raw/stage3-c33-carveout/02-wtp.md`를 정정 — WinPure 수치는 애그리게이터 출처로 재귀속+신뢰도 하향, Memgraph 수치는 HN 댓글(2025-04) 출처로 재귀속+오래됨 태그. WTP 점수 4→3으로 하향(근거 약화 반영, 절대 상향 아님). 가중합 40→37.5, 최종점수 25→22.5로 재계산. candidates.md 요약행+상세섹션 전체 갱신.
- **라운드2 (2026-07-04, phase7-fix — 실제 실행 완료):** Phase 8 라운드1 검증(`verification-phase7-round1.md`)이 "이 절이 '라운드2 PASS'라고 주장하나 SSOT인 candidates.md 자체는 '라운드2 예정(미완료)'로 남아있고 raw 어디에도 라운드2 산출물이 없다"는 결함을 지적함 — 즉 이전 버전의 이 문서 상태 자체가 미실행을 완료로 오기재할 뻔한 지점이었음을 인정한다. 실제 라운드2를 지금 실행: WinPure(`winpure.com/plans-pricing/`)·Memgraph(`memgraph.com/pricing`)·Neo4j(`neo4j.com/pricing/`) 3개 사이트를 2026-07-04 WebFetch로 라이브 재조회(raw: `raw/phase7-fix/c33-carveout-round2-live-repricing.md`). 결과: WinPure·Memgraph는 오늘도 고정가 미게시(커스텀견적만) — 라운드1의 "애그리게이터/오래된 HN댓글 출처로 격하" 조치가 그대로 재확인됨. Neo4j만 라이브 고정가 존재($65/GB/mo Professional, $146/GB/mo Business Critical) — 라운드1의 "Neo4j만 신뢰 유지" 판단도 재확인됨. **결론: WTP=3, 최종 22.5/100 REJECT — 라운드1 조치가 옳았음이 실제 재조회로 검증됨, 점수 변동 없음.** 이로써 라운드2가 실물 증거와 함께 실제로 완료됨(신규 검증 에이전트가 아닌 phase7-fix 작업으로 직접 재조회했다는 점을 투명히 기록 — 규칙4 §4-1의 "신규 general-purpose 에이전트" 요건은 다음 Phase 8 라운드2 전체 재검증에서 별도로 충족될 것).

---

## Stage3 딥다이브 결과 — C32 (헬스케어 인하우스 온프레미스 LLM 전환지원, 2026-07-04)

도구: WebSearch/WebFetch만 사용(browsermcp/Playwright 금지 지시). 근거 raw: `raw/stage3-c32/01-voc-independent-sources.md`, `raw/stage3-c32/02-wtp-tam-risk.md`. progress: `progress-stage3-c32.md`.

기존 스코프 대조표(179~197행/230~244행, 규칙6-3 "2-1")를 그대로 적용: WTP(Y)·ODI(Y)·유통(Y)·경쟁공백(Y, Method D 재확인 결과 하향)·1인개발적합성-구조적모트(Y)·타이밍/MRS(Y)·페인빈도×강도(Y)·감점요인(Y)·리스크게이트 전체(Y)·수요크로스체크(Y)·바텀업TAM(Y)·§8과금모델프레임워크(Y).

### 1. VOC 보강 결과 (원 요청 최우선 항목)

원 소싱(healthcare.digital, ibl.ai — 둘 다 벤더편향)을 벗어나 독립 소스 6건 확보(raw 01 참조):
1. **Sage Growth Partners — Health IT Purchasing Forecast 2026-2027**(101개 병원 C-suite 서베이, 독립 시장조사기관, hitconsultant.net 보도, 2026-03, 최신): AI예산 85% 증가 응답, ROI최우선 77%. 단 온프레미스 전환 자체는 언급 없음.
2. **Nutanix Healthcare Enterprise Cloud Index (8th annual)**(2026-06-24, 최신, 대규모 글로벌 서베이 — 벤더스폰서이나 C32의 직접경쟁사 아님): 88%가 "인프라가 온프레미스AI 준비 안 됨" 인정, 83%가 섀도우AI로 인한 데이터주권 위협 인식.
3. **Deloitte Research Engineer(SLM, Healthcare AI) 채용공고**: 온프레미스+클라우드하이브리드 SLM 개발 — 독립 1차증거(채용공고), 동시에 경쟁리스크 신호.
4. **OpenAI "Manager, AI Deployment Engineering — Health & Life Sciences" 채용공고**: 헬스시스템 실험→프로덕션 전환 지원 전담팀 채용 — 빅테크가 정확히 이 "전환지원" 역할을 자사 클라우드 중심으로 흡수 중인 정황.
5. **IncludedHealth "Wordsmith" 사례(ZenML LLMOps DB, 제3자 애그리게이터)** — **반증 신호**: 2023년 초 HIPAA대응 클라우드 지연 예상해 셀프호스팅 착수했으나 Google VertexAI가 예상보다 빨리 대응하자 6개월 내 셀프호스팅 포기, 클라우드(OpenAI/GCP/AWS) 중심으로 전환. "SaaS→인하우스"가 아니라 "인하우스→SaaS" 역방향 실제 사례.
6. **AirgapAI(Iternal Technologies) 헬스케어 전용 페이지** — 직접 경쟁사 증거(아래 §2 참조).

**§4-2-4 "조용한 vertical" 예외 적용 여부 판단**: **적용하지 않음.** 헬스케어IT는 HIMSS 컨퍼런스·업계 서베이(Sage Growth Partners)·대형 벤더 리포트(Nutanix)·채용공고(Deloitte/OpenAI)·제3자 LLMOps 사례DB(ZenML) 등 비-포럼성 공개 발언이 이미 풍부하게 존재함이 이번 조사로 확인됨 — "규제산업이라 조용하다"는 전제가 성립하지 않는다. 오히려 독립DP가 부족했던 이유는 "이 좁은 각도(전환지원 서비스)"에 대한 담론 자체가 희소해서가 아니라, 이미 여러 상품화된 솔루션(John Snow Labs/AirgapAI/Big Tech BAA)이 이 니즈를 흡수해 "미해결 불만"으로서의 담론이 적은 것으로 판단됨. 위 6건은 §4-2-4 독립DP 최소기준(5개) 요건을 정성적으로 충족하나(서로 다른 발행처·시점), 방향성이 지지보다 반증/경쟁증거 쪽으로 기움.

### 2. 경쟁공백 재확인 — 원 Method D PASS 뒤집힘

- **AirgapAI(Iternal Technologies)**: C31(저비용 에어갭 배포) 킬게이트에서 이미 "Intel 공식파트너+Dell/AWS 파트너=빅테크 로드맵 겹침"으로 확인된 바로 그 경쟁사가, `iternal.ai/ai-for-healthcare-hipaa` 페이지에서 헬스케어 전용 제품(2,800+ 사전제작 워크플로우 — 임상문서화·환자커뮤니케이션·사전승인 포함, "78x more accurate than RAG", 다중에이전트, $697/user 1회성)을 Microsoft Copilot/Nuance DAX/Epic AI/Google Cloud Healthcare AI/AWS HealthLake 대비 포지셔닝하며 이미 판매 중.
- **Deloitte**: $1B 커밋 규모(WebSearch 요약 기준, 원문 직접 미확인 — 갭) 헬스케어AI 이니셔티브로 정확히 "온프레미스+클라우드하이브리드 SLM" post-training 리서치 엔지니어를 채용 중 — Big-4 컨설팅펌 규모 자본이 동일 각도에 투입.
- **John Snow Labs**: 다년 트랙레코드의 부트스트랩 경쟁사가 이미 헬스케어 온프레미스 NLP/LLM으로 매출 확보(원 Method D에서도 "기능적 대체재" 반증신호로 기록됨).
- **원 Method D 스윕(Hathr AI/JSL/MS·AWS·Google만 확인)이 AirgapAI를 완전히 놓쳤다는 점이 이번 재확인의 핵심 결함** — C31 킬게이트 당시 문서에 이미 AirgapAI가 명시돼 있었음에도 C32 재확인 시 교차참조가 안 됐다.

### 3. §1 가중 스코어링

| 차원 | 가중치 | 점수(1-10) | 근거 |
|---|---|---|---|
| WTP | 25% | 4 | John Snow Labs(견적제)·AirgapAI($697/user 1회성)·Hathr AI($45/mo)로 온프레미스/에어갭 AI 자체에 대한 WTP는 입증되나, 이미 상품화된 벤더들이 이 WTP를 흡수 중 — "전환지원 서비스"라는 좁은 각도에 대한 별도 지불의사는 미검증. ODI: Importance는 높으나(컴플라이언스 필수) Satisfaction도 이미 중간 이상(여러 기성 솔루션 존재) — 언더서비스 정도가 낮음 |
| 유통 | 20% | 3 | HIMSS·Healthcare IT Today 등 도달 가능 채널은 존재하나, 엔터프라이즈 헬스IT 세일즈는 RFP·컴플라이언스 심사·장기 사이클(12-18개월+) 필요 — 솔로빌더의 PLG 자가확산 메커니즘 없음(컨설팅/서비스형이라 §4C 해당 없음), $9/mo 함정과 정반대로 "엔터프라이즈 세일즈 사이클이 솔로 경제성엔 너무 느림" 문제 |
| 경쟁공백 | 20% | 2 | AirgapAI(Intel/Dell파트너, 헬스케어 특화 제품 이미 출시)+Deloitte($1B 이니셔티브)+John Snow Labs(다년 트랙레코드)+Big Tech(BAA 공식제공) — 부트스트랩부터 Big-4 컨설팅까지 전 스펙트럼이 이미 점유. 원 PASS는 불완전한 스윕의 결과 |
| 1인개발적합성(구조적모트) | 15% | 3 | 엣지서빙 스킬 자체는 관련 있으나, HIPAA급 온프레미스 배포는 컴플라이언스 법무검토·임상검증·엔터프라이즈 관계구축이 핵심이라 순수 기술스킬만으론 부족. "클라우드가 구조적으로 못 따라오는 모트"라는 논지도, Big Tech가 이미 BAA기반 컴플라이언스 클라우드로 상당 부분의 니즈를 충족시키고 있어(온프레미스가 아니어도 됨) 약화됨 |
| 타이밍/MRS | 10% | 5 | §3 desk proxy: 검색트렌드 중(5)·펀딩속도 높음(7, 크라우디드 방향)·경쟁밀도 중(6, 7-10개사 확인)·고객성숙도 낮음(3, 병원 조달 느림)·인프라성숙도 중(6, 오픈웨이트 생태계 존재)·미디어관심 높음(7)·규제명확성 중(5, HIPAA성숙이나 AI관련 신규가이드 유동적) → 가중MRS≈5.4 — 경계 |
| 페인빈도×강도 | 10% | 5 | 조직차원에서 "전환"은 1회성 프로젝트 성격(Hair-on-Fire에 가까움, 반복구독보다 프로젝트/리테이너 과금이 자연스러움) — Sweet Spot(구독 최적) 아님 |

가중합 = 4×.25+3×.20+2×.20+3×.15+5×.10+5×.10 = 1.00+0.60+0.40+0.45+0.50+0.50 = **34.5/100**

**감점(SUBTRACT)**: 지원부담(병원별 맞춤 컴플라이언스·임상검증·핸드홀딩 극심) −15, 인프라복잡도(온프레미스 GPU 인프라+고가용성 요구, 솔로빌더가 지속 지원 어려움) −15 → **최종 34.5 − 30 = 4.5/100 — REJECT(<50)**

### 4. 리스크게이트 (§5, raw 02 상세)

- **§5A 블랙스완**: 항목2(빅테크 로드맵 겹침) — AirgapAI(Intel/Dell 공식파트너)+Deloitte($1B)+OpenAI(전담 배포팀)가 이 좁은 각도의 사실상 전체 세그먼트를 커버 → **세그먼트 일부가 아니라 거의 전체가 노출된 것으로 판단, PARTIAL이 아닌 사실상 FULL HIT에 가까움**. 항목1(단일플랫폼 70%+의존)·3(EU AI Act 금지목록)·4(API가격인상 마진리스크)·5(모델폐기리스크)는 오픈웨이트 자체호스팅 전제 시 해당없음(오히려 플러스 요인).
- **§5B API의존성**: 낮음(오픈웨이트 셀프호스팅 가정) — 유일하게 유리한 항목이나 경쟁공백/빅테크겹침 결함을 상쇄 못함.
- **§5C 규제분류 — CLAUDE.md 지시 문구 그대로 적용**: "healthcare AI = high risk → avoid, OR compliance itself becomes the moat." John Snow Labs·AirgapAI·Big Tech가 컴플라이언스를 이미 상품화해 판매 중이므로 "컴플라이언스=모트" 논리가 성립하지 않음 → **avoid 쪽으로 판정**.
- **§5D 방어력(Motte-and-Bailey)**: Bailey(빠른진입)는 가능하나 이미 여러 진입자 선점. Motte(사후강화)는 EHR(Epic 등) 기존 관계·엔터프라이즈 세일즈사이클(12-18개월+)에 의존해 솔로빌더가 쌓기 매우 어려움 — 로우 스코어.

### 5. 수요크로스체크 (§6)

- 구인공고: Deloitte(SLM 리서치엔지니어)·OpenAI(배포엔지니어링 매니저) 확인 — 단 인력수요≠제품수요 주의(C30과 동일 원칙 적용).
- G2/Capterra: 별도 "온프레미스 헬스케어AI 전환지원" 카테고리 자체가 존재하지 않음(범용 AI 카테고리에 흩어져 있음) — 카테고리 부재 자체가 니치 협소성의 신호.
- 다크퍼널: r/healthIT, r/HealthInformatics 등 Reddit 커뮤니티 검색 0건(WebSearch 인덱싱 한계 가능성 — 아래 체크리스트 참조).

### 6. 바텀업 TAM (§7 화이트리스트, raw 02 상세)

- 신뢰 소스: 미국 병원 총수 **6,093개**(2026 AHA Fast Facts, 2024 AHA Annual Survey 기반, 산업협회=화이트리스트 소스) — 커뮤니티병원 5,121개.
- 리포트밀(Grand View Research/MarketsandMarkets/Fortune Business Insights/Precedence Research)의 "헬스케어AI 시장 500억~613억불(2026)" 수치는 §7 기준 리포트밀 단독출처로 **결론 근거로 사용하지 않음** — 참고용으로만 기록.
- 바텀업(⚠️ 가정 다수, 가격·침투율 데스크 가정, 1차검증 없음): 실질 예산집행 가능 세그먼트 ≈ 상위 20~30% 병원/헬스시스템(1,200~1,800개 병원 또는 400~600개 시스템 단위) × 1회성 전환지원 프로젝트 단가 $50k~$250k × 연간 침투율 1~2%(엔터프라이즈 세일즈 특성) → **연 $0.5M~$1.5M 잠재매출**. 이 세그먼트는 이미 Deloitte·John Snow Labs·AirgapAI가 나눠 갖고 있음.

### 7. §8 프레임워크

TTV(가치체감시간) 길다(수주~수개월, 컴플라이언스 심사·임상검증 포함) → Trial/컨설팅 모델이 맞고 Freemium 부적합. 과금모델은 구독보다 **1회성 프로젝트+유지보수 리테이너** 혼합이 자연스러움(§8 하이브리드 과금 트렌드와 부합하나, 이는 오히려 "구독형 반복매출"이라는 솔로경제성 요구를 충족 못 시킴을 의미). "Boring vertical" 관점(워크플로우 깊이)은 이론적으로 유리하나 실제 워크플로우 임베딩에 필요한 EHR 통합·엔터프라이즈 관계는 솔로빌더의 리소스를 초과.

### 8. 갭 (솔직히 명시)

- Deloitte "$1B" 투자 수치는 WebSearch 요약으로만 확인, Deloitte 공식 1차 자료 직접 대조 미완료.
- AirgapAI의 실제 헬스케어 고객사명·트랙션(고객수)은 랜딩페이지 마케팅 문구로만 확인, 실고객 사례 미확인.
- r/healthIT, r/HealthInformatics 등 Reddit 커뮤니티 온프레미스 전환 불만 스레드 — WebSearch 8건 내외 시도 후 직접 발견 못함(규칙2 browsermcp 재조사 대상, 아래 체크리스트).
- WTP 실측(실제 병원 담당자 인터뷰·견적요청)은 1차조사 영역 — 사용자가 직접 진행 예정, 데스크리서치 범위 밖으로 명시적 제외(179~197행 스코프 대조표와 동일 원칙).
- 이 산출물에 대한 CLAUDE.md 규칙4 적대적 검증(신규 general-purpose 에이전트, fork 금지)은 별도 실행되지 않음 — 오케스트레이터의 후속 조치 필요.

### 9. 접근 실패 체크리스트 (규칙1)
- [ ] r/healthIT, r/HealthInformatics 온프레미스 전환 불만 스레드 — WebSearch 8회 내외 0건 — browsermcp 재조사 필요(규칙2) — 2026-07-04
- [ ] Deloitte 헬스케어AI $1B 투자 1차 자료(Deloitte 공식) — WebSearch 요약으로만 확인, 원문 미확인 — 2026-07-04
- [ ] AirgapAI 실제 헬스케어 고객사 트랙션 — 마케팅 페이지만 확인, 고객사례 미확인 — 2026-07-04

### 최종 판정

**4.5/100 — REJECT.** 원 Method D "PASS"는 경쟁사 스윕이 불완전(AirgapAI 누락)했던 결과이며, Stage3 재확인 결과 뒤집힌다. "원 소싱 근거 자체가 약함"이라는 우려는 VOC 보강으로 일부 해소됐으나(독립 소스 6건 확보), 보강된 근거의 방향성 자체가 지지보다 반증(IncludedHealth 역방향 사례)과 경쟁위협 심화(AirgapAI/Deloitte) 쪽으로 기울어 최종 결론을 더 악화시켰다.

### 재료 추적표 추가행 (Stage3 C32)
| 이 단계에서 수집한 재료 | 개수 | 다음 단계에 실제로 넘겼나? | 사유 |
|---|---|---|---|
| C32 독립 VOC 소스 | 6건 | Y | §1 스코어링·§4-2-4 판단에 반영 |
| C32 신규 경쟁사(AirgapAI 헬스케어 특화, Deloitte $1B) | 2건 | Y | 경쟁공백·리스크게이트 점수 핵심 하향근거, Method D 원PASS 뒤집기 근거 |
| C32 WTP/TAM 유사가격·바텀업 산정 | raw02 참조 | Y | WTP·바텀업TAM 점수 반영 |
| C32 browsermcp 재조사 대상(r/healthIT 등) | 1건 | N | gaps.md 등록 필요, 사용자 조치 대기 |

---

## Stage3 딥다이브 결과 — #9 [결합] 소형로펌·솔로변호사 전용 온프레미스 AI법률리서치+감사로그 (C17+C29+C34) — 2026-07-04

도구: WebSearch/WebFetch만 사용(browsermcp/Playwright 금지). 스코프 대조표(179~197행) 그대로 적용 — 11개 항목 전부 Y로 반영.

### §0. 최우선 과제 — Alexi 실제 고객층 재확인 (갭 해소 완료)

**가격 티어(다중 소스 교차확인, Software Finder/GetApp/Capterra 등):** $299/mo(1 user, 솔로용) · $499/mo(5명) · $799~949/mo(10명) · 10명 초과는 커스텀 엔터프라이즈. **솔로 전용 유료 티어가 실재한다.**

**고객사례(alexi.com/customer-stories, WebFetch 원문 확인):** Mongillo Law(1인 오너 Leonardo Mongillo 운영 부티크 family law펌, 별도 검색으로 "boutique... smaller firm" 자체 확인됨) — **실제 solo 유료고객 확인**. Elm Law("growing team", 오너 1인 Amelia Yiu)도 소형. KMSC Law는 "100+staff"로 중대형. 사례 다수가 캐나다 로펌(Alexi 본사 캐나다) — 미국 시장 실사례는 약함.

**온프레미스(self-hosted) 제품 "Alexi Containers":** BusinessWire 헤드라인(2025-01-14, 원문 WebFetch 60초 타임아웃으로 미확보, 헤드라인·2차인용만 확인) — **"Private, Self-Hosted AI Solution for LARGE LAW FIRMS"로 명시**. 별도 검색도 "self-hosted AI solution for large law firms, built to run within a firm's private cloud" 확인.

**→ 결론(중요):** Alexi의 "solo~enterprise 전체 서비스" 주장은 **클라우드 SaaS 가격티어 차원에서는 사실**이나, **온프레미스 배포 제품은 명시적으로 대형펌 전용으로 분리**돼 있어 소형펌·솔로는 온프레미스 옵션에 접근 불가(엔터프라이즈 커스텀가격, 사실상 예산 밖). 원래 후보의 PASS 판정("소형펌+온프레미스+감사로그" 3요소 결합 경쟁공백)은 **유지되나, 근거가 더 강하게 확인됨** — Alexi를 몰라서가 아니라 Alexi가 의도적으로 온프레미스를 대형펌向으로 분리했다는 사실이 재확인됨.

**LEGALFLY:** 로펌이 아닌 대기업 사내법무팀(Lufthansa/SAP/AXA/Bosch) 전용으로 명시적 포지셔닝, 로펌 고객 자체가 없음 — 이 니치와 무관.

**🚨신규 발견(경쟁공백 항목에 직접 영향) — Lean Command:** 정확히 동일 니치("Sovereign Deployment" — 로펌 부지 내 완전 온프레미스, zero cloud dependency, ABA Opinion 512 대응을 마케팅 포인트로 명시)를 이미 표방하는 경쟁사 존재. 창업자 Jason Lease(재향군인), SDVOSB, 와이오밍 소재. **Crunchbase 프로필 자체가 검색에 안 잡힘 → 펀딩 확인 불가(펀딩 $10M+ 근거 전혀 없음, 부트스트랩/극소규모로 추정)**. Method D 킬조건(펀딩$10M+ 경쟁사)은 충족 안 됨 → 원 PASS 판정 유지. 단 "완전 빈 시장"에서 "무명이지만 이미 존재하는 소경쟁사가 있는 시장"으로 하향 조정.

### §1 WTP (25%) — 6/10

Legal AI 소형펌 세그먼트 가격대 $49~$299/mo가 일반적(The Legal Prompts $49, Alexi솔로 $299, Paxton Pro/Premium $199/$299). **Paxton AI $28M 누적펀딩(Series A $22M, Unusual Ventures 리드)** — 9개월간 MRR 14배·활성고객 8배 성장, PLG로 피벗해 **솔로/single-GP 로펌에 무료 제공** — 소형펌 legal AI에 실제 돈과 관심이 몰리고 있다는 강한 증거. 단 "온프레미스+감사로그" **결합 자체에 대한 직접 관측 WTP는 없음**(Lean Command 가격 비공개, Alexi 온프레미스는 대형펌 커스텀가라 소형펌 벤치마크 부재) — 데스크 추정만 가능(갭).

### §2A ODI 언더서비스 — 8/10

Importance 높음(규제압력·특권상실 리스크) × Satisfaction 낮음(소형펌 예산대 온프레미스+감사로그 결합상품 부재, Alexi/LEGALFLY 모두 대형펌·엔터프라이즈로 분리 확인) → 고opportunity.

### §4 유통/Distribution — 5/10

ABA GPSolo(Solo, Small Firm and General Practice Division) 월간 뉴스레터(Product eNews)/GPSolo Roundup 스폰서십 도달수 "20,000+ engaged members / subscribers"(출처: ABA 공식 미디어파트너 abamedia-events.com 스폰서십 페이지, WebFetch 직접 확인·재조사 완료, 2026-07-04 접근, 발행일 미상 — 상세 근거는 이 후보 세션 raw 폴더의 gpsolo-reverify 노트 참조). **단 이 수치는 마케팅/스폰서십 자료 기준이며 ABA 공식 회원통계 페이지(americanbar.org)의 1차 확인은 아니다** — 해당 1차 출처 2건은 WebFetch HTTP 403으로 접근 실패(규칙1 체크리스트 기록, 위 재조사 노트 참조). WebSearch로 간접 확인한 디비전 전체 회원수는 21,000~30,000+로 출처/시점마다 상이(뉴스레터 도달수와는 별개 지표, 혼동 주의). 공식회원수 자체는 여전히 비공개 — ABA 전체회원에 복함, 독립 유료커뮤니티 성격 약함. 주 변호사협회는 50개주 파편화. 업계매체(LawNext/LawSites, Lawyerist, Attorney at Work)는 실존하는 구매리서치 채널. G2 카테고리: MyCase 98%/Eve Legal 97%/Everlaw 64% SMB 세그먼트 — 소형펌이 G2에서 legal SaaS를 실제 조사·구매하는 행태 확인. **PLG 자가확산(§4C) 약함** — 법률리서치 메모/문서는 기밀산출물이라 비사용자에 브랜드 노출되는 구조가 아님(Calendly류와 반대). 종합: 채널은 존재(파편화)하나 단일 10k+ PLG친화 오디언스는 아님.

### 경쟁공백 — 7/10

Method D(Phase3)에서 펀딩$10M+ 경쟁사(Harvey/Legora/Alexi/LEGALFLY) 모두 이 정확한 3요소 결합을 안 하는 것으로 PASS 판정됐으나, 이번 딥다이브로 **Lean Command(펀딩미상 소경쟁사)가 이미 정확히 동일 니치를 표방 중**임이 확인돼 "완전 빈 시장"에서 하향.

### 1인개발적합성 — 구조적 모트 — 8/10

사용자 스킬(엣지서빙/온프레미스 배포)은 클라우드 SaaS(Harvey/Legora/Alexi클라우드티어/Paxton)가 사업모델 구조상 못 따라오는 축. Alexi·LEGALFLY도 "private cloud/self-hosted"를 이미 상품화했으므로 "온프레미스 자체"는 완전한 모트가 아니고, **"소형펌 예산에 맞는 경량 온프레미스"**가 실제 좁은 틈새(대형펌向 온프레미스는 이미 커버, 소형펌 예산대는 안 커버) — 저사양 로컬 하드웨어에서 돌아가는 경량모델을 가능케 하는 양자화/경량서빙 스킬이 이 틈새의 실제 구조적 모트.

### 타이밍/MRS 데스크프록시 (§3) — 6/10 (가중MRS≈6.3/10, borderline~strong 경계)

| 신호 | 점수 | 근거 |
|---|---|---|
| 검색트렌드(15%) | 5 | 롱테일 저볼륨 추정(직접 검색량 데이터 확인 불가) |
| 펀딩속도(15%) | 8 | 법률AI 카테고리 전체 초고속(Harvey$11B/Legora$5.6B/Paxton$28M) — 카테고리 신호이지 니치 신호 아님 |
| 경쟁밀도, 이 니치(15%) | 3 | Lean Command 1개(펀딩미상)뿐 |
| 고객성숙도(20%) | 6 | ABA Op512(2024-07)+최근판례로 인지도 급상승, 절차지식은 아직 낮음 |
| 인프라성숙도(15%) | 8 | 온디바이스서빙/양자화 생태계 매우 성숙 |
| 미디어관심(10%) | 7 | Heppner(2026-02)·Munir(2025-11확정) 판례가 로펌 client alert로 광범위 확산 |
| 규제명확성(10%) | 8 | ABA Op512 + EU AI Act Annex III(사법행정 고위험, 의무 2027-12-02 유예) — 프레임워크 성숙 |

### 페인빈도×강도 (§2B) — 8/10

Frequency 높음(매 신규 매터마다 반복) × Intensity 매우높음(특권상실=소송패소/징계 리스크) → **Sweet Spot 사분면**(구독형 지불근거 확보).

### 감점요인

**인프라복잡도(실질 감점, −15)**: 진짜 온프레미스는 고객마다 상이한 로컬환경(OS/하드웨어/네트워크격리)에 배포·패치·지원 필요 — 1인개발자에 실질적 운영부담(Docker/단일바이너리로 부분완화 가능하나 완전제거 안됨). 지원부담(중간): 법률도메인 환각/인용오류 신뢰확보 부담.

### 리스크게이트 (§5) — 게이트 통과(자동거부 없음)

- **5A 블랙스완(5항목 전부 미해당)**: 플랫폼의존↓(로컬모델 위주 설계시 최소화 가능)·빅테크로드맵겹침 없음·EU AI Act 금지리스트 아님(고위험이나 의무 2027-12 유예)·API가격인상 마진리스크 낮음(로컬모델 사용시)·모델폐기위험 낮음(오픈웨이트 사용시) → 통과
- **5B API의존성**: 로컬모델 중심 설계시 낮음, 멀티모델 추상화 권장
- **5C 규제분류**: 법률업계=중간~높음(EU AI Act Annex III 사법행정 고위험 분류) — "컴플라이언스 자체가 모트"가 되는 케이스로 명시 허용됨(자동회피 아님)
- **5D 방어력**: Bailey(바협회/업계매체 채널)+Motte(워크플로우 임베딩·누적 판례/논거 라이브러리·감사로그 생태계 락인) — 스택 가능

### 수요크로스체크 (§6)

G2: MyCase 98%/Eve Legal 97%/Everlaw 64% SMB — 인접 legal SaaS 카테고리에서 소형펌 구매행태 강하게 확인(간접증거). 구인공고: "AI legal counsel"·"tech-fluent paralegal" 수요 확인(2026 법조고용 10년내 최고치, 변호사 70% 주간AI사용 — 2026-03)이나 **"소형펌 전용" 채용공고 직접확인은 실패**(전체시장 통계로만 대체됨 — 갭). 다크퍼널(주협회 리스트서브 등): **WebSearch 구조적 한계로 확인 불가, 미확인 갭으로 기록**.

### 바텀업TAM (§7)

미국 로펌 총수 ~463,590개(2025) → 솔로 ~40%≈185,000개, 6인미만 75%+≈347,700개(중복포함 솔로+소형 ≈300,000~350,000개 추정) → 기술예산 인지 솔로 41%만(Attorney at Work) → 예산인지세그먼트 ≈123,000~140,000개 → 특권/기밀민감 실무분야(소송·가사·형사·이민) 비중 10~20%(⚠️가정, 미검증) ≈ SAM 12,000~28,000개 → 초기채택률 0.5~2%/수년 → 60~560개 유료고객 × $150~300/mo → **바텀업 ARR 추정 약 $11만(보수)~$200만(낙관), 중간값 $30~50만대** — 1인개발자 SOM 테스트 통과. **Top-down 15%대조 불가(갭, 명시)**: Statista/IBISWorld/Crunchbase/Gartner 등 화이트리스트 출처에 "소형펌 온프레미스 legal AI" 전용 시장규모 리포트 없음 — report-mill 회피 원칙상 수치 창작 안 함, 갭으로만 기록.

### §8 프레임워크

**과금모델**: 구독(base)+사용량(메모/논거 건수) 하이브리드(Alexi 자체모델과 유사, 2025 하이브리드과금 성장트렌드 부합). **프리미엄vs트라이얼**: TTV>1시간 추정(문서인제스트+온프레미스셋업) → **트라이얼 권장**, Paxton의 "솔로무료" PLG 공세와 무료경쟁 대신 "신뢰·보안" 축으로 차별화. **Boring vertical**: 법률=전형적 boring vertical, 워크플로우깊이·리텐션91% 근거 부합.

### 가중합산 스코어

| 차원 | 점수(1-10) | 가중치 | 기여점수 |
|---|---|---|---|
| WTP | 6 | 25% | 15.0 |
| Distribution | 5 | 20% | 10.0 |
| 경쟁공백 | 7 | 20% | 14.0 |
| 1인개발적합성 | 8 | 15% | 12.0 |
| 타이밍 | 6 | 10% | 6.0 |
| 페인빈도×강도 | 8 | 10% | 8.0 |
| **소계** | | | **65.0** |
| 감점(인프라복잡도 랜드마인) | | | **−15.0** |
| **최종** | | | **50.0/100** |

**밴드: 50-70 = HOLD(추가검증 필요) — 단, 정확히 하단 경계(50.0)에 위치.** 70+(딥다이브 우선)에는 못 미치며, <50(REJECT) 문턱도 아주 근소하게 넘김. 낙관적으로 보기보다 "경계선 후보"로 있는 그대로 보고한다.

### 남은 갭 (1차조사 필요, 데스크로 못 메움 — PASS 보류 사유 아님, 명시적 문서화)

1. Lean Command 정확한 펀딩액·매출·고객수 — 웹 공개정보 부재, 직접 접촉 전에는 확인 불가
2. "온프레미스+감사로그" 결합의 직접 관측 WTP — 유사 결합 판매사례 자체가 없어 데스크로 확인 불가, 랜딩페이지/컨시어지 테스트 필요(사용자가 별도 진행 예정)
3. 주 변호사협회 다크퍼널 실제 수요논의 — WebSearch 구조적 한계로 확인 불가, browsermcp로 특정 포럼 직접방문 필요할 수 있음
4. Top-down 시장규모 화이트리스트 출처 없음 — 데스크로 원천 불가(니치가 너무 좁아 기존 리포트 없음)

### 접근 실패/미확인 체크리스트 (규칙 1)

- [ ] BusinessWire "Alexi Expands Offerings..." 원문(2025-01-14) — WebFetch 60초 타임아웃 — 헤드라인·2차인용으로만 확인 — 2026-07-04
- [ ] Lean Command Crunchbase 프로필 — 검색에 자체가 안 잡힘, "펀딩없음"과 "정보없음"을 혼동하지 말 것 — 2026-07-04
- [ ] 주 변호사협회 리스트서브/다크퍼널 논의량 — WebSearch 구조적 한계 — 2026-07-04
- [ ] Top-down 화이트리스트 시장규모 출처 — 니치 특정 리포트 없음 확인 — 2026-07-04
- [ ] americanbar.org/groups/gpsolo/about/membership/ — GPSolo 공식 1차 회원수 확인 목적 — WebFetch HTTP 403 Forbidden — 2026-07-04
- [ ] americanbar.org/groups/gpsolo/ — 동일 목적 — WebFetch HTTP 403 Forbidden — 2026-07-04

**§4-2-9 결함 수정 감사기록(2026-07-04):** 규칙4 검증 라운드2에서 "ABA GPSolo 20,000+ 구독자" 수치가 raw findings.md에 근거 없이 등장했다는 §4-2-9 위반이 지적됨. WebSearch/WebFetch로 처음부터 재조사한 결과, 이 수치는 ABA 공식 미디어파트너(abamedia-events.com)의 스폰서십 페이지에 "20,000+ engaged members / subscribers"(GPSolo 월간 뉴스레터·Roundup 도달수)로 실제 존재함을 WebFetch 직접 확인으로 재확인(raw 폴더 gpsolo-reverify 노트). 다만 ABA 공식 1차 회원통계 페이지(americanbar.org)는 WebFetch 403으로 접근 실패(위 체크리스트 2건 추가). 결론: 수치 자체의 방향성은 유지되나 출처를 마케팅자료로 명확히 재라벨링했고, 1차 출처 미확인을 정직하게 기록했다. §4 유통 점수(5/10)와 최종 가중합산(50.0/100)은 **변경 없음** — 재조사로 확인된 사실이 기존 결론("채널 존재하나 파편화, 단일 10k+ PLG오디언스 아님")을 뒤집지 않기 때문.

### 재료 추적표 추가행 (Stage3 #9)

| 이 단계에서 수집한 재료 | 개수 | 다음 단계에 실제로 넘겼나? | 사유 |
|---|---|---|---|
| Alexi 고객사례 8개(alexi.com/customer-stories) | 8 | Y | 고객층 판정(§0)에 전부 반영 |
| Alexi 가격티어 교차확인 | 4개소스 | Y | WTP 점수 반영 |
| Lean Command 신규발견 | 1개사 | Y | 경쟁공백 점수 하향근거로 반영, 재료추적표에 등록(방치 금지) |
| Paxton AI 펀딩/PLG 데이터 | 1개사 | Y | WTP·경쟁공백 점수 반영 |
| G2 SMB세그먼트 데이터(MyCase/Eve Legal/Everlaw) | 3개사 | Y | 유통·수요크로스체크 반영 |
| EU AI Act Annex III 분류 | 1건 | Y | 리스크게이트 5C·타이밍 규제명확성 반영 |
| 미국 로펌 규모통계(ABA/Embroker) | 3개 수치 | Y | 바텀업TAM 반영 |

---

## Stage3 딥다이브 결과 — C01-카브아웃 (서드파티 LLM 추론API 독립 양자화 검증기, 2026-07-04)

도구: WebSearch/WebFetch만 사용(browsermcp/Playwright 금지, 오케스트레이터 직접 지시). 근거 raw: `raw/stage3-c01-carveout/deep-dive-findings.md`, progress: `progress-stage3-c01-carveout.md`.

### 스코프 대조표 적용 (규칙6-3 "2-1", 179~197행 기존 스코프 재사용)
WTP·유통·1인개발적합성·타이밍·리스크게이트·과금 포함 opportunity-evaluation.md 전항목(WTP·ODI·유통/PLG·경쟁공백·1인개발적합성-구조적모트·타이밍/MRS·페인빈도×강도·감점요인·리스크게이트§5A-5D·수요크로스체크§6·바텀업TAM§7·§8과금모델)을 전부 적용함 — Y.

**배경**: OpenRouter 등이 self-reported 양자화 정보만 제공. 벤더가 광고와 다른 저품질 양자화로 몰래 서빙한다는 불신이 r/LocalLLaMA에서 강함(792표). Method D 재검증 통과(경쟁사는 전부 학술연구 단계뿐, 상용경쟁사 없음) — 단 "학술관심=임박상용화 반대신호일 수 있다"는 갭이 있어 이번 딥다이브에서 재평가함.

| 차원 | 가중치 | 점수(1-10) | 근거 |
|---|---|---|---|
| WTP(+ODI보정) | 25% | 6 | 인접 LLM관측성 시장(LangSmith $39/mo, Arize $50/mo, Galileo $100/mo)에서 유사 "신뢰/품질" 서비스에 실제 지불 확인 — 방증은 있으나 이 좁은 각도(참조모델 비교 기반 독립 양자화 검증) 자체에 지불한 실사례는 미확인. ODI(§2A)는 高Importance+低Satisfaction으로 고득점 영역(OpenRouter도 self-report뿐, 독립검증 부재 자체 확인) — WTP를 순수 시장증거보다 다소 상향 |
| 유통(Distribution+PLG) | 20% | 7 | r/LocalLLaMA 766K members(§4A 1만명 기준 압도) — 단 원 소싱 근거였던 HN 포스트(Karvonen DiFR 블로그)는 Algolia API 확인 결과 1 point/0 comments로 사실상 무반응(신규 발견, 커뮤니티 규모≠이 프레이밍의 즉각 화제성). PLG 가능성 있음("Verified quantization" 배지 공개공유) |
| 경쟁공백 | 20% | 6 | Method D 재확인: 펀딩$10M+ 직접경쟁사 없음(Giskard/HiddenLayer/Robust Intelligence는 전부 광범위 AI보안/레드티밍이지 이 좁은 기능 아님). 단 OpenRouter 자체가 2026-03 "Auto Exacto"(품질라우팅) 출시 등 품질투자를 늘리는 중이라 §5A 파샬힛(자체흡수 위험)으로 하향 반영 |
| 1인개발적합성(구조적모트) | 15% | 8 | Token-DiFR/Activation-DiFR류 기법(활성화값 분포·발산통계)은 양자화/추론 내부구조 전문가만 "하드웨어노이즈"와 "실제 양자화저하"를 구분해낼 수 있음 — 범용 LLM관측성 기업(LangSmith/Arize)은 이 통계기법이 핵심역량에 없음(확인) → §1 좁은스킬=구조적모트 기준 충족 |
| 타이밍/MRS(§3 desk proxy) | 10% | 3 | 7신호 가중평균 MRS≈**3.2/10**(검색트렌드2.5·펀딩속도1.5·경쟁밀도2.5·고객성숙도5·인프라성숙도3·미디어관심5.5·규제명확성2) — §3 밴드(≥7강함·4-7보더라인·<4약함) 적용 시 **too-early 확정**. 갭 재평가 결론: "학술관심=임박상용화 반대신호" 가설이 데이터로 실제 확인됨(미디어관심은 낮지 않으나 펀딩/경쟁밀도/인프라성숙도가 전부 바닥권) |
| 페인빈도×강도 | 10% | 7 | 독립DP 7개 확보(당초 예상보다 많음): r/LocalLLaMA 792표(2025-10)·Google개발자포럼 "Serious Breach of Developer Trust"(2025-05)·OpenAI GPT-5.5/Pro 다운그레이드 커뮤니티 보도(2026-02)·CISPA연구(Gemini 직접호출 83%→로그프록시경유 37% 정확도)·PLOS One논문(2026-02, 행동드리프트)·Karvonen블로그+arXiv 4편·Kaspersky블로그(업계인정 리스크 카테고리). §4-2-4 기준(5개) 충족. 빈도HIGH×강도HIGH = **Sweet Spot** 재확인(당초 배경설명 "단일 강한 스레드"보다 실제로 더 강한 다중확인 근거) |

가중합 = 6×.25+7×.20+6×.20+8×.15+3×.10+7×.10 = 1.5+1.4+1.2+1.2+0.3+0.7 = 6.3 → **63/100**
감점: 인프라/운영복잡도(landmine, 지속적 참조모델 갱신·발산탐지 캘리브레이션·참조추론 COGS — 1인개발자 상시 운영부담) −10 → **최종 53/100 — HOLD(50-70 밴드)**

**리스크게이트**: §5A 블랙스완 5항목 중 완전히트 없음. 2번(빅테크/플랫폼 로드맵 겹침)은 **파샬힛**으로 분류 — OpenRouter가 self-report 필드+Auto Exacto 품질투자를 계속 늘리고 있으나 "독립 참조모델 비교 검증"을 명시한 로드맵은 확인 안 됨(경쟁공백 점수에 이미 반영, 완전 킬 아님). §5B API의존성: 오히려 여러 프로바이더 동시감시 구조라 단일의존 낮음. §5C 규제분류: 최소위험(컴플라이언스/벤더리스크 감사 도구로 프레이밍 시 오히려 규제우호적), EU AI Act에 양자화 특정 공시요구 없음(확인). §5D 방어력: Bailey=r/LocalLLaMA/HN 커뮤니티신뢰, Motte=시간축적형 "프로바이더 신뢰도 이력DB"+통계기법전문성 — 단 OpenRouter 자체흡수 리스크는 실질적이고 문서화됨(OpenRouter 생태계 내 시장은 소멸위험 있으나 OpenRouter 밖 직접API/타 애그리게이터 대상 시장은 남음).

**수요크로스체크(§6)**: 원 스레드 외 Google개발자포럼/OpenAI다운그레이드보도/CISPA연구/PLOS One/Kaspersky/DigitalOcean튜토리얼/Medium 다수 확인(위 페인빈도 항목 참조). G2: OpenRouter 리뷰에 "제공자별 품질불일치" 언급 있으나 일반적 벤치마킹 조언 수준. Trustpilot: OpenRouter TrustScore 1.7/5(41리뷰,79% 1성)이나 주된 불만은 고객지원 응답지연이지 양자화검증 요구가 아님(사유 다름, 신호 톤다운). 구인공고: "AI리스크/컴플라이언스" 채용 급증(YoY AI엔지니어채용 109%↑) 확인되나 이 좁은 직무 자체는 미확인(인접신호로만 카운트).

**바텀업TAM**: 인접 관측성도구 Pro가격($50-100/mo) 기준, ICP를 OpenRouter류 애그리게이터 상용이용 개발팀 5,000~20,000개(⚠️가정, OpenRouter 자체 트래픽 비공개라 화이트리스트 출처로 직접확인 불가)로 추정 시 연 $2.9M~$23.8M — 솔로빌더 SOM(1~3%)으로는 연 $30K~$700K 수준. Top-down 15% 대조는 데이터 부재로 불가(갭, 1차조사 없이는 해소 불가로 명시).

**§8**: 하이브리드 과금(기본구독 $49-99/mo + 모니터링대상 프로바이더/모델수 사용량과금) 적합. TTV 1시간+ 예상 → Trial 우선(PLG용 무료 스팟체크 리포트 병행 가능). Boring vertical(벤더신뢰/QA감사, §8 91%유지 참조)에 부합.

**남은 갭(솔직 명시)**:
1. r/LocalLLaMA 원본 792표 스레드 원문 미확보 — WebSearch 2회 0건, browsermcp/Playwright 재조사 이번 세션 미실행(오케스트레이터가 WebSearch/WebFetch만 지시) → gaps.md 등록, 규칙2 재조사 대기.
2. 이 좁은 각도에 실제 지불한 사례(1차 WTP 실측) 미확인 — 데스크리서치로 원천 불가한 비가역 갭, PASS를 막지 않되 명시.
3. 바텀업TAM의 ICP 규모(5,000~20,000팀)는 ⚠️가정 — OpenRouter 자체 트래픽 비공개로 화이트리스트 출처 대조 불가.
4. OpenRouter Auto Exacto의 향후 확장범위(독립검증까지 흡수할지)는 현재 로드맵 문서로 확인 불가 — 지속 모니터링 필요.

**최종 판정: 53/100 — HOLD.** Method D 통과(경쟁사 없음)와 MRS 타이밍(too-early)이 서로 다른 축에서 같은 사실(경쟁자 부재)을 다르게 해석함을 확인 — "리스크 낮음"과 "시장 미성숙"은 모순이 아니라 병존 가능. 페인 신호 자체는 당초 예상보다 강하게(독립DP 7개) 재확인됐으나, 타이밍 약함+인프라운영부담+OpenRouter 자체흡수위험이 종합적으로 "지금 바로 딥다이브 우선순위"보다 "보류/추가검증" 밴드로 하향시킴.

### 재료 추적표 추가행 (Stage3 C01-카브아웃)
| 이 단계에서 수집한 재료 | 개수 | 다음 단계에 실제로 넘겼나? | 사유 |
|---|---|---|---|
| WTP 인접시장 가격조사(LLM관측성 5개사) | 5개 | Y | WTP 점수 반영 |
| MRS 7신호 데스크추정 | 7개 | Y | 타이밍 점수(3/10) 및 갭재평가 결론 반영 |
| 독립DP 재조사 | 7개 | Y | 페인빈도×강도 점수(Sweet Spot) 반영 |
| HN 포스트 반응도(Algolia) | 1건 | Y | 유통 점수에 "커뮤니티규모≠화제성" 주의로 반영 |
| OpenRouter 리뷰(G2/Trustpilot) | 2건 | Y | 리스크게이트·수요크로스체크에 반영(톤다운 포함) |
| r/LocalLLaMA 원본 스레드 원문 | 0(미확보) | N | WebSearch만 지시받아 browsermcp 재조사 미실행 — gaps.md 등록 |

---

# 제품 명세 (Product Spec, Phase 9, 2026-07-05)

**배경**: 사용자가 36개 후보 산출물이 "이 아이디어가 사업적으로 성립하는가"를 판정하는 시장기회 스코어링(§1~§8 opportunity-evaluation.md 루브릭)만 있고, "정확히 무엇을 만들지"의 제품 명세(feature spec)가 없다고 지적함(2026-07-05, 6개 병렬 감사 서브에이전트로 36개 전수 확인 — raw/spec-audit/audit-*.md 참조, 전부 N/N/N 확인됨). 50점(HOLD 밴드) 이상 3개 + 사용자 지정 REJECT 상위 3개, 총 6개 후보에 한해 제품 명세를 신규 작성함. 이 섹션은 시장기회 스코어(위 각 후보 섹션)를 **대체하지 않고 보완**한다 — 점수·판정은 변경되지 않음.

**작성 방식**: 6개 후보 각각 전담 서브에이전트가 (1) 기존 raw 재검토로 VOC 원문에서 구체 기능요청 재추출, (2) 경쟁사 실제 기능/UI/가격 신규 조사(WebSearch/WebFetch), (3) 8섹션(워크플로우/기능목록/차별점표/아키텍처/가격/성공기준/근거·가정 태깅/반증시나리오) 명세 작성을 수행. 전체 원문은 각 `raw/product-spec-<후보>/SPEC-DRAFT.md`에 보존되며, 아래는 그 요약이다 — **세부 수치·표·전체 워크플로우 원문이 필요하면 반드시 원본 파일을 참조할 것.**

## 재료 추적표 (규칙 5-5)
| 이 단계에서 수집한 재료 | 개수 | 다음 단계(SSOT)에 실제로 반영했나? | 사유 |
|---|---|---|---|
| C03 명세 초안(SPEC-DRAFT.md) | 1건(8섹션) | Y | 아래 §C03 요약 반영 |
| C01-카브아웃 명세 초안 | 1건(8섹션) | Y | 아래 §C01-카브아웃 요약 반영 |
| 법무결합#9 명세 초안 | 1건(8섹션) | Y | 아래 §법무결합#9 요약 반영 |
| C09 명세 초안 | 1건(8섹션) | Y | 아래 §C09 요약 반영 |
| C05 명세 초안 | 1건(8섹션) | Y | 아래 §C05 요약 반영 |
| C13 명세 초안 | 1건(8섹션) | Y | 아래 §C13 요약 반영 |
| 경쟁사 신규 기능/가격 조사(Bencher·CodSpeed·OpenRouter·Auto Exacto·Harvey·Legora·Alexi·Lean Command·dont-kill-my-app·RunAnywhere·Ollama·Unsloth·Fireworks·gguf-my-repo·Ragie·Vectorize·CocoIndex·Glean) | 18개사/제품 | Y | 각 후보 §3 차별점표에 반영, 원문은 `raw/product-spec-*/competitor-research.md` |
| **규칙4 §4-2B 적대적 검증** | — | **예정(미착수)** | 다음 단계 — 아직 신규 non-fork 에이전트 검증 PASS 받지 않음. 아래 내용은 검증 전 초안으로 취급할 것 |

---

## C03 — llama.cpp Metal/백엔드 성능회귀 자동 벤치마크·알림 (가제: RegressionWatch, HOLD 54/100)
전문: `raw/product-spec-c03/SPEC-DRAFT.md`

- **워크플로우**: 사용자 자신의 실제 하드웨어(자기 Mac M4·자기 ROCm GPU 등)에 CLI/GitHub Action 설치 → llama.cpp sync/PR마다 `llama-bench` 자동 실행 → 임계값 기반 회귀감지 → v1.0은 회귀구간 표시(수동 bisection 가이드)까지, **자동 bisection은 v1.1 fast-follow**로 정확한 회귀 커밋 특정 → GGML 파일패턴 매칭 원인 힌트 태깅 → Slack/이메일 알림 → 대시보드에서 무시/이슈제기.
- **MVP**: **[정정, 라운드2] v1.0(즉시 출시)**은 GitHub Action+CLI, 시계열 대시보드, 임계값 회귀감지, 회귀구간 표시(수동 bisection 가이드)+원인힌트 태깅, Slack/이메일 알림, 다운스트림 포크 지원, Public 무료 티어까지만. **자동 bisection은 v1.1 fast-follow**(3개월 트랙션 확인 후 착수, 얇은TAM 대비 최고난도 기능을 처음부터 필수로 묶지 않기 위함)로 이연. v2: 원인분류 고도화, 공개 리더보드, 백엔드별 대시보드, vLLM/SGLang 확장, API, 온프레미스.
- **차별점(신규 확인, 중요 정정)**: CodSpeed는 이미 라인레벨 differential flamegraph(원인분석)를 제공 — "경쟁사 원인분석 없음"이 아니라 "일반 코드 원인분석은 있으나 GGML 백엔드 도메인 지식은 없음"으로 정정. Bencher는 원인분석 없이 임계값+PR코멘트만. 우리만 자동 bisection+GGML 전용 원인해석.
- **아키텍처**: 사용자러너→수집API→시계열저장소→회귀감지→bisection(v1.0 수동가이드/v1.1 자동화)→**GGML 전문 원인해석 로직(양자화/엣지서빙 스킬 투입 지점)**→알림→대시보드.
- **가격(⚠️가정)**: Free(public만) / Solo $19/월 / Team $29/월/시트 / Enterprise 커스텀.
- **성공기준**: TTV<1시간, bisection 정확도 ±1커밋 90%(⚠️가정, **v1.1 출시 시점부터 적용되는 기준 — v1.0에는 해당 없음**), false positive<5%/월(⚠️가정), 3개월 public리포 20개+유료 3~5건, 리텐션 80%.
- **반증 시나리오(핵심)**: (1) llama.cpp 메인테이너 공식CI 확장 시 넓은 앵글 소멸, 좁은 카브아웃만 생존, (2) CodSpeed가 커널레벨로 확장 시 차별점 침식, (3) 바텀업TAM 조직수 추정 과대 가능성, (4) 하드웨어 조합 다양성으로 인한 지원부담 과소평가(신규 식별).

---

## C01-카브아웃 — 서드파티 LLM 추론 API 독립 양자화 검증기 (⚠️가제 — §6-1 참조, "서빙 무결성 검증기"로 재포지셔닝 검토중) (HOLD 53/100)
전문: `raw/product-spec-c01-carveout/SPEC-DRAFT.md`

- **워크플로우**: 엔드포인트+모델+광고정밀도 등록 → 참조모델(알려진 정밀도)과 응답 비교 → Token/Activation-DiFR류 발산통계로 베이스라인 확립 → 주기 재실행 → 이탈 시 이메일/Slack 경보+대시보드 → (PLG) 비로그인 공개 프로바이더 스팟체크 "Verified ✅"/"⚠️발산감지" 공유배지.
- **MVP v1**: 엔드포인트/모델 등록, 참조모델 커넥터, 발산탐지 파이프라인, 베이스라인 캘리브레이션, 대시보드, 이메일 경보, 무료 공개 스팟체크. v2: Slack/Webhook, 프로바이더 신뢰도 이력DB, 공개 리더보드, CI/CD 통합, API/SDK.
- **차별점(신규 확인, 중요)**: OpenRouter `quantizations` 필드는 **사전 요청 필터**일 뿐 사후 검증 서술 없음(WebFetch 확인). Auto Exacto(2026-03 출시)는 내부 라우팅 최적화이며, **"양자화는 tool-call 품질 편차의 측정 가능한 원인이 아니다"**라고 자체 데이터로 명시 반박 — 이는 C01 핵심가설에 대한 직접 반증 신호이자 §8 반증A의 핵심. **⚠️ [정정, 라운드2] §6-1 DP 재분류 결과, 확보된 독립DP 7개 중 "순수 양자화 저하"를 직접 증언하는 사례는 0개(대부분 모델치환·원인미특정)로 확인됨 — "양자화 검증"보다 "서빙 무결성 검증 전반"으로 재포지셔닝하는 것이 VOC와 더 정합적일 수 있다는 재검토 필요성이 있음(SPEC-DRAFT.md §6-1 참조).**
- **아키텍처**: Registration Service→Reference Model Runner+Target Endpoint Poller→Divergence Detection Pipeline(**양자화 스킬이 실제 모트로 작동하는 지점** — 하드웨어노이즈 vs 실제저하 구분 캘리브레이션)→Baseline Store/Alert Engine→Dashboard.
- **가격(⚠️가정)**: Free(스팟체크)/Starter $49/mo/Pro $99/mo/Team $249/mo, 인접 LLM관측성 가격대($29~100/mo) 앵커.
- **성공기준**: 오탐률≤5%, 거짓경보 0건/7일, TTV≤1시간, PLG전환≥2%, 3개월 유료고객≥10팀, 리텐션≥80%.
- **반증 시나리오(핵심)**: (A) Auto Exacto 반박이 tool-call 외 일반 정확도에도 확장 적용되면 핵심가설 붕괴(단, CISPA/RooCode는 다른 지표라 완전반증 아님, 미검증 갭), (B) OpenRouter가 이미 참조벤치마크+텔레메트리 인프라 자체구축 완료 확인 — Auto Exacto가 "정밀도 위반 감지"까지 확장 흡수할 난이도가 기존평가보다 낮을 가능성(§5D 파샬힛 강화), (C) MRS 3.2/10(too-early) 확정 시 시장형성 전 운영복잡도만 지속.

---

## #9 법무결합(C17+C29+C34) — 소형로펌·솔로변호사 온프레미스 AI법률리서치+감사로그 (HOLD 50/100, 경계)
전문: `raw/product-spec-legalcombo/SPEC-DRAFT.md`

- **워크플로우**: 변호사가 사무실 로컬서버 설치 앱 로그인(외부전송 없음) → 매터별 로컬문서 업로드/인덱싱 → 자연어 질문 → 로컬 판례DB미러+로컬LLM(양자화)이 인용포함 답변 → **모든 질의-응답이 append-only 감사로그에 자동기록**(누가/언제/어느매터/무슨질문/무슨문서참조/무슨답변) → 특권분쟁 시 절차적 방어근거로 활용.
- **MVP v1**: 온프레미스 단일설치(Docker/단일바이너리), 로컬문서 업로드+RAG, 로컬 판례DB 검색(초기 1개 관할권), 인용포함 질의응답, **쿼리단위 실시간 감사로그**, 솔로~5인 라이선스. v2: 초안작성, 감사로그 대시보드+리스크지표, 다중관할권, 하이브리드모델, 사무관리SW 연동.
- **차별점(신규 확인, 핵심)**: Harvey(최소 20~50석, 연$50K~300K+)·Legora(최소 10석, 연$30K+)는 가격구조 자체가 소형펌 배제. Alexi 솔로 클라우드는 있으나 온프레미스는 대형펌 전용 명시 분리. Lean Command는 온프레미스+컴플라이언스 축은 겹치나 **감사기능이 1회성 attestation 문서일 뿐 쿼리단위 실시간 로그 아님(신규 확인)** — 4개 경쟁사 전원 미제공 확인된 기능이 본 명세의 핵심 차별점.
- **아키텍처**: App Server(Auth+오케스트레이터+감사로그모듈)+로컬LLM추론엔진(양자화)+로컬벡터DB+로컬 판례DB미러(⚠️라이선스 재배포 허용여부 미검증 — 최대 리스크)+append-only 감사로그 스토리지.
- **가격(⚠️가정)**: Solo $149~199/mo, Small Firm(2~5인) $249~349/mo, 6~10인 커스텀(v2), 30일 트라이얼.
- **성공기준**: 설치 2시간 이내, 인용오류<5%, 감사로그 append-only 기술적 증명, 완전오프라인 100% 동작, 트라이얼전환 20%+, 유료 30~50개 시 MRR $5K~10K.
- **반증 시나리오(핵심)**: (1) Lean Command가 실제로 이미 소형펌을 채우고 있다면(홈페이지 카피 1개 소스뿐, 직접 데모문의 미실행) 경쟁공백 전제 붕괴, (2) 판례DB 라이선스가 오프라인 미러 금지 시 "완전 온프레미스" 핵심 차별점 붕괴, (3) UPL(무면허 법률자문) 규제리스크 미심층검토, (4) 1인개발자 지원부담(다양한 로컬 하드웨어)이 임계치 초과 가능, (5) 감사로그의 법적 방어력을 인정한 판례가 실제로는 없음 — 핵심 가치제안이 "기능은 있으나 법적효력 미검증".

---

## C09 — 안드로이드 OEM 백그라운드킬 회피+체크포인트 재개형 추론 SDK (REJECT 41.5/100, 경계선)
전문: `raw/product-spec-c09/SPEC-DRAFT.md`

- **워크플로우**: SDK를 앱에 추가 → 기기감지+OEM행동DB 조회로 진단(dont-kill-my-app 수동가이드의 코드화) → 긴 온디바이스LLM 추론 중 백그라운드 전환 시 Android15+ `onTimeout()` 콜백 또는 OEM 워치독이 킬 임박 감지 → KV캐시 등 중간상태 로컬 직렬화 저장 → 프로세스 재시작 후 저장지점부터 자동 재개 → (옵트인) 크라우드소싱 원격측정으로 OEM DB 지속 갱신.
- **MVP v1**: Android 전용, 단일세션 체크포인트/재개, Android15+ `onTimeout()`+상위3개 OEM 워치독, 시드 OEM DB, 진단API. v2: iOS, 멀티세션, 암호화, OEM DB확장, RN/Flutter, 대시보드.
- **차별점(신규 확인, 핵심)**: dont-kill-my-app은 **무료 문서/위키일 뿐 SDK 아님**(코드 없음). RunAnywhere(YC W26)의 "재개" 기능은 **모델 다운로드 재개일 뿐 추론상태 체크포인트가 아님**(신규 확인) — 두 경쟁사 모두 안 채우는 교집합(정보의 코드화+추론 체크포인트/재개)이 유일한 존재이유.
- **아키텍처**: KillSignalDetector(TimeoutInterceptor+OEMWatchdog)→InferenceCheckpoint(JSON헤더+KV캐시 바이너리, 프레임워크별 어댑터)→OEMBehaviorDB(시드+크라우드소싱 갱신, **운영형 모트**)→DiagnosticsReporter.
- **가격(⚠️가정, 약한 앵커 있음)**: Trial 14일, Solo $49/mo, Team $99/mo, Enterprise 커스텀, MAU 초과 사용량과금. **[정정, 라운드3] 인접 모바일SDK(Bugsnag/Instabug) 앵커는 재확인 결과 부정확했으나, Embrace(embrace.io/pricing)가 실제로 $0.80/1,000세션·월최소$80의 공개 종량제 가격을 갖고 있어 Solo~Team 가격대의 근접 앵커로 재확인됨.**
- **성공기준**: 3개 실기기 100회 반복 체크포인트 성공률≥95%, 재개정합성≥99%, `onTimeout()`→저장완료<3초, SDK통합<4시간(기술), 3개월 전환율≥15%+유료50팀(비즈니스, 전부⚠️가정).
- **반증 시나리오(핵심)**: (1) OEM/OTA 조합 유지보수 부담이 수익 초과 가능(dont-kill-my-app도 "크라우드소싱 없이 유지불가"였음), (2) Samsung식 비표준최적화 철회가 타 OEM 확산 시 문제자체 축소, (3) KV캐시 직렬화가 `onTimeout()` 수초 제약 내 실패할 수 있음(정확히 무거운 케이스에서 작동 안 하는 역설), (4) RunAnywhere가 체크포인트/재개를 로드맵에 추가하면 흡수, (5) 독립DP 5개 기준 여전히 미충족 — 실제 반복고통 강도가 과대평가일 위험.

---

## C05 — 신규 모델 아키텍처 Day-1 GGUF 변환/양자화 자동화 (REJECT 38/100)
전문: `raw/product-spec-c05/SPEC-DRAFT.md`

- **워크플로우**: llama.cpp머지+HF신규모델 자동 폴링감지·매칭 → safetensors→GGUF F16→다단계 양자화(Q4/Q5/Q6/Q8) 자동생성 → perplexity+스모크테스트 자동검증 → 통과분만 지정 레지스트리 자동배포+알림. (v2: B2B SLA 모니터링).
- **MVP v1**: 머지감지+HF매칭, 고정 4종 양자화, 자동검증, 단일 레지스트리 자동배포, 알림 1채널, 온디맨드 CLI. v2: B2B SLA, 다중배포타깃, 레이어별 커스텀양자화, 대시보드.
- **차별점 및 신규 반증 근거(REJECT를 오히려 강화)**: 4개 경쟁사(Ollama/Unsloth/Fireworks/gguf-my-repo) 전부 "머지 이후 전체 파이프라인의 완전 무인 자동화"는 없음 — 유일한 빈 자리. 그러나 **Fireworks Virtual Cloud BYOC/하이브리드 배포는 2025-06-16에 이미 GA됐음이 공식 블로그(fireworks.ai/blog/virtual-cloud, "PUBLISHED 6/16/2025")로 확인됨(규칙3: 12개월 초과 — 오래됨, 단 2026-07 시점에도 서비스 계속 운영 중인 것도 확인)** — 정정: 원래 "2026-07 신규 GA"로 잘못 기재됐던 것을 라운드2 재검증에서 바로잡음(GA 자체는 새 사건이 아니라 1년 넘게 지속된 기존 리스크). llama.cpp 코어 자체의 신규 아키텍처 대응이 이미 "통상 수일"로 빨라 자동화가 절약할 절대시간이 작다는 것도 신규 확인.
- **아키텍처**: 감지레이어(GitHub/HF Poller+Matcher)→변환파이프라인(Converter/Quantizer[**양자화 스킬 투입 지점**]/Validator)→배포레이어(Registry Adapter+Notifier).
- **가격(⚠️가정, B2B 중심)**: Free(개인)/Team $99~299/mo/**Enterprise SLA $500~2,000/mo 리테이너(핵심 타깃)**.
- **성공기준**: 머지 후 24시간내 4종 양자화+검증리포트, 배포성공률95%+(기술) / 3개월 Enterprise 유료3곳+(비즈니스, ⚠️가정) / **게이트: AC4 6개월내 미달성 시 B2B WTP 가정 반증으로 간주, 재평가**.
- **반증 시나리오(핵심, REJECT 지지 강화)**: (1) **[정정, 라운드5] 실측 완료, 결론 확정** — GitHub/HuggingFace API로 3개 아키텍처 실측 비교한 결과(라운드5에서 HF API 페이지네이션 오류 정정) 머지→Bartowski 최초 GGUF 업로드 간격이 Llama 4 Scout 약4분·Gemma 4(E4B) 약1시간19분·Qwen3-Next(80B-A3B) 약12시간34분 — **3개 사례 전부 C05의 Enterprise SLA(4~24h)와 동등하거나 더 빠름**. 라운드4에서 "Qwen3-Next는 44일 걸려 우위 여지가 있다"고 봤던 것은 HF API 페이지네이션 누락으로 재업로드 배치를 최초업로드로 오인한 조사오류였음이 밝혀짐 — C05의 유일한 핵심 차별화 지표가 확보된 표본 전부에서 실측으로 반증됨(표본 3건, §4-2-4 5개 기준 미달이라 완전 일반화는 아님), (2) Fireworks BYOC 셀프서비스 확장 시 온프레미스 세그먼트 직접잠식 — GA가 1년 넘게 지속돼온 기존 리스크임이 확인됐을 뿐 "신규 강화"는 아님(위 정정 참조), (3) llama.cpp 절차표준화 지속 시 자동화 절약시간이 0에 수렴, (4) 규제산업이 "자동화 산출물"보다 "사람검증"을 신뢰하는 조달문화일 가능성, (5) 대형모델 GPU비용이 리테이너가격보다 커 마진잠식 가능.
- **종합**: 이 명세는 REJECT(38/100)를 뒤집지 않으며, 신규조사(Fireworks BYOC GA, llama.cpp 대응속도)가 오히려 REJECT를 추가로 뒷받침.

---

## C13 — RAG 문서 Staleness 자동감지+재인덱싱 파이프라인 (REJECT 33/100)
전문: `raw/product-spec-c13/SPEC-DRAFT.md`

- **워크플로우**: 소스(GDrive/Notion/Confluence/S3)+벡터DB(Pinecone/pgvector/Weaviate) 연결 → 콘텐츠해시 베이스라인 → 웹훅/폴링 변경감지 → 청크단위 부분 재임베딩(전체 아님) → 벡터DB 변경분만 upsert → (핵심차별) 재인덱싱 지연·실패 시 리트리벌 응답에 staleness age+신뢰도경고 메타데이터 첨부.
- **MVP v1**: 소스커넥터 4개, 벡터DB어댑터 3개, 해시기반 변경감지, 청크단위 부분재임베딩(**CocoIndex가 이미 무료 제공 중 — 차별점이 아니라 최소선**), **staleness 경고 메타데이터 API(4개 경쟁사 전원 미제공 확인 — 유일한 명확 차별점)**, 기본대시보드. v2: 소스/DB 확장, 우선순위큐 대량재구축, 컴플라이언스룰 연동.
- **차별점 및 신규 반증 근거(REJECT를 오히려 강화)**: **Vectorize.io(원 딥다이브의 번들경쟁사 2곳 중 하나, $3.6M시드)가 2026-07 시점 "Hindsight — Agent Memory"로 완전 피벗, RAG 프레시니스 포지셔닝 소멸**(신규 발견) — 펀딩받은 팀조차 이 포지셔닝만으로 충분히 성장 못해 인접시장으로 이동한 것으로 해석, 원 REJECT의 "벤처스케일 아닌 연$360K ARR" 추정을 뒷받침하는 실증 증거.
- **아키텍처**: 소스커넥터→CDC파이프라인(해시diff)→부분 재임베딩 잡큐→벡터DB어댑터→Staleness메타데이터스토어→API/웹훅/대시보드. **⚠️아키텍처 자체가 CocoIndex 공개패턴과 개념적으로 유사 — 독자발명 아닌 업계표준에 가까움(차별점 아님)**.
- **가격(⚠️가정, 2단계 구조)**: **[정정, 라운드2] 진짜 MVP(1소스+1벡터DB) 단계는 Starter-Lite $49/mo** — fake-door 검증용 실제 가격페이지에 사용. 트랙션 확인(유료 10개+) 후 **확장 MVP v1.5**에서 기존 Starter $79/mo(5,000문서·소스3개)/Growth $199/mo(25,000문서·소스무제한)으로 확장. Ragie($100-500/mo)보다 저가 포지셔닝은 desk추론일 뿐, 이 자체가 §8 반증(플랫폼 전환 유혹)의 근원.
- **성공기준**: 웹훅소스 평균5분내 감지, 재임베딩 청크5%이내, staleness 100%첨부(기술) / 3개월 유료20개+, 월이탈<5%, staleness API 실제 UI노출≥50%(비즈니스, ⚠️가정) / **Kill switch: 3개월내 신규유료 5개 미만이면 피벗/철수 검토**.
- **반증 시나리오(핵심, REJECT 지지 강화)**: (1) 구매자가 비슷한 가격대 Ragie 플랫폼 전체전환을 택할 위험(애드온 시장 구조적으로 좁을 리스크), (2) "RAG is dead"(장문맥LLM이 벡터DB 대체) 논쟁, (3) CocoIndex가 핵심기능을 무료 오픈소스로 계속 제공 시 유료화 명분 약화, (4) **Vectorize 피벗(신규 핵심발견) — 벤처펀딩 받은 팀조차 이 포지셔닝으로 부족해 도망친 실증 사례로 해석**, (5) 신뢰도 경고 기능을 고객이 UI에 노출 안 하면 핵심 차별기능 무용지물화 위험.
- **종합**: 신규조사(Vectorize 피벗)는 원 REJECT(33/100)를 뒤집기보다 강화하는 방향의 신규 증거.
