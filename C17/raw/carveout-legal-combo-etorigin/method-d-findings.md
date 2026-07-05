# Method D 킬게이트 — 카브아웃 재검증 (raw, WebSearch만)

조사일: 2026-07-04. 도구: WebSearch만 (사용자 지시로 browsermcp/Playwright 금지).

---

## 1. 결합아이디어: 소형로펌·솔로변호사 전용 온프레미스 AI법률리서치 + 감사로그 (C29+C34+C17 결합)

### 검색 쿼리 및 핵심 결과

1. "on-premise self-hosted AI legal research tool small law firms 2026"
   - Alexi: "no cloud" 포지셔닝, single-tenant, 중북미 중~대형 로펌 대상이라는 설명 등장
   - Paxton AI: 소형/솔로 대상이지만 클라우드 기반(온프레미스 명시 없음)
   - LEGALFLY: 온프레미스 anonymization, 규제산업 대상

2. "solo practitioner attorney AI software on-premise privileged data funding"
   - NexLaw: zero-data-retention 정책이나 클라우드 SaaS (온프레미스 아님)
   - Harvey: $500M+누적, $11B밸류, 그러나 25~50석 미니멈+$1,200/월/석 — 소형/솔로 배제 명시

3. LEGALFLY 펀딩 확인: **€15M+ Series A (2024-07, Notion Capital 주도)**. On-premise anonymization 방식. 타깃: 유럽 로펌·기업 법무팀·금융/보험 섹터(Slaughter & May, Allianz 파트너십) — **엔터프라이즈 전용, 소형/솔로 타깃 아님**을 여러 출처가 명시.

4. Alexi 펀딩 확인: **$11M Series A (2024-06, Draper Associates/Drive Capital) + 총 $15M 누적**. Single-tenant/private VPC/"Alexi Containers" 온프레미스형 배포 제공. **단, 일부 소스는 "solo practitioners부터 500+lawyer 대형펌까지" 전체 스펙트럼 서비스 주장** — 이는 결합아이디어의 "소형로펌 전용" 차별화를 약화시키는 반대신호. 단 실제 pricing/セ일즈모션은 확인 불가(모호), 온프레미스 옵션이 실제로 솔로/소형 세그먼트에 어느 정도 채택됐는지는 불명.

5. "attorney-client privilege AI cloud data waiver small firm on-premise solution 2026"
   - **Lean Command "Sovereign Deployment"**: ABA Opinion 512 컴플라이언스 정조준, 완전 온프레미스(zero cloud), 로펌 자체 하드웨어. 창업자 Jason Lease는 공군 재향군인, **SDVOSB(Service-Disabled Veteran-Owned Small Business)** — 펀딩 정보 검색 결과 전무(공식 VC라운드 발표 없음, 정부조달형 소기업으로 추정). **$10M+ 펀딩 확인 안 됨.**

6. Alexi/LEGALFLY의 소형펌 대상 여부 재확인
   - Alexi: "firms of all sizes, from solo practitioners to large enterprises" 주장 존재(출처 신뢰도 중간) — 그러나 다른 소스는 "50~500+lawyer 펌" 언급, 실제 주력 세그먼트는 중~대형으로 추정.
   - LEGALFLY: 명확히 "엔터프라이즈/금융보험 섹터 전용, 소형/솔로 비타깃"으로 여러 소스 일치.

7. "audit log / provenance / citation" 조합: Clearbrief(인용 검증 툴, 온프레미스 아님, 펀딩 미확인), 그 외 감사로그+온프레미스+소형펌 정확 결합 펀딩$10M+ 사례 없음.

### 판정 근거 요약
- **온프레미스 + 법률리서치** 자체는 Alexi($15M)·LEGALFLY(€15M+)가 이미 자본화. 단 둘 다 중~대형/엔터프라이즈 세그먼트가 주력이라는 것이 다수 출처 일치.
- **온프레미스 + 소형로펌/솔로 특화 + ABA512 대응**은 Lean Command가 정확히 이 각도를 이미 제품화했으나 펀딩$10M+ 미확인(오히려 SDVOSB 소기업).
- **감사로그/프로버넌스(누가 어떤 문서에서 답변이 나왔는지 추적)를 소형펌 온프레미스와 결합한 펀딩$10M+ 경쟁사는 발견되지 않음.**

---

## 2. C33 카브아웃: SMB 경량 셀프호스팅 지식그래프

- "lightweight self-hosted knowledge graph tool SMB 2026 funding" → Memgraph, LinkedDataHub, BookStack, DokuWiki 등 언급되나 대부분 무료/오픈소스 위키형, SMB전용 지식그래프 상용 펀딩사례 없음.
- Memgraph 펀딩 확인: **$14.2M 누적, 전부 Seed 단계 (최대 $9.34M, 2020-11, M12 리드)** — Series A 이상 없음. In-Q-Tel 등 투자자 포함. Memgraph는 범용 그래프DB이지 "SMB 경량 셀프호스팅 KG" 특화 상품이 아님.
- Neo4j($325M Series F)/MS Fabric/Google/Palantir는 기존에 이미 킬 사유로 확인됨(candidates.md C33 원본). SMB향 경량 셀프호스팅 특화 펀딩$10M+ 경쟁사는 발견 안 됨.

## 3. C35 카브아웃: 소규모 주거용 시공업체, 단일trade 전용 경량 SaaS

- "single trade electrician plumber small residential contractor software funding 2026" → **Probook: $34M Series A(a16z 리드) + $6M seed(Sequoia 리드), 총 $40M 누적(Fortune/FoxBusiness, 2026-06-23)**. 포지셔닝: "AI operating system for home service businesses — HVAC/plumbing/electrical" — **정확히 이 카브아웃(소규모 주거시공, 단일trade)을 정조준.**
- Trayd: $10M in 3 weeks(YC), specialty trade contractor 대상이나 payroll/HR/compliance 특화(제품각도 다름, 시공업체 전반 대상).

## 4. C36 카브아웃: 비-모바일/의료 프라이버시버티컬 온디바이스 연합학습

- "federated learning fraud detection banks funding" → **Duality Technologies: 총 $63M 누적($20M+2018, $16M SeriesA 2020-Intel Capital리드, $30M SeriesB-LG Tech Ventures리드).** 금융/은행 프라이버시보존 연합학습 정확히 이 각도(Scotiabank 파일럿, Cyber Defence Alliance 컨소시엄). **금융사기탐지 서브버티컬은 이미 $10M+ 자본화된 직접 경쟁사 존재.**
- 제조 IoT 예측정비: C3 IoT($110M+)/Uptake($85M) 발견되나 이들은 클라우드 중앙집중형 AI이지 연합학습(FL) 기반이 아님 — 기전 다름, 직접경쟁 아님.
- 국방/군사 FL: EdgeAgentX(연구), Shield AI(엣지자율 스택, FL전용 아님), Smack Technologies($32M, "frontier lab" 군사AI 모델이나 FL특화 명시 없음) — **FL을 정확히 겨냥한 펀딩$10M+ 경쟁사는 국방/제조 서브버티컬에서 발견 안 됨.**
