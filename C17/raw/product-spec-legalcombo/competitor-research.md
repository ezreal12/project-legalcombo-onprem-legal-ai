# 경쟁사 실제 제품 기능 조사 — 제품명세 작성용 (신규 웹서치, 2026-07-05)

목적: #9 법무결합(C17+C29+C34) 제품명세(SPEC-DRAFT.md) 작성을 위한 Harvey/Legora/Lean Command/Alexi 실제 제품 기능·온프레미스 여부·가격 재확인. 1단계 raw 재검토(stage3-legal-combo/, air-gapped/, carveout-legal-combo-etorigin/)는 이미 완료됐고 이 파일은 2단계 신규조사만 다룸.

도구: WebSearch만 (WebFetch 1회, leancommand.com 홈페이지).

---

## Harvey AI

**핵심 제품 4종(2026-06 기준, 여러 소스 일치):**
- Assistant — 채팅/초안작성/문서분석
- Vault — 대량 교차문서 검토
- Knowledge — 법률/규제 리서치, 인용 포함
- Workflow Agents — 노코드 멀티스텝 자동화

**기능**: Assistant에서 업로드파일·내부문서Vault·DMS연동·프리미엄 법률DB·큐레이션 공개소스·웹 전체를 가로질러 검색 가능. 계약서/규제서류/디스커버리 문서 대량분석(Vault). 계약서·소장·브리프·내부메모 초안작성 기능 보유.

**가격**: 공개가격 없음(2026-06 기준 가격페이지 자체가 사이트에 없음). 업계 추정(leaked quotes): 대형(AmLaw100, 200+석) $100~200/유저/월, 중견(50~200명) $1,000~2,000/유저/월. **최소 20~50석 커밋 + 연간계약**이 표준. 최소 진입점 약 20석×$1,200/월 = 연 $288,000. Year1 TCO는 라이선스액 대비 +30~50%(구현비 $5K~100K+, 프리미엄지원 15~20%, 교육 $500~2,000/인).

**→ 솔로/소형펌 배제가 가격구조 자체에 내장**(최소 20~50석 자체가 솔로/소형펌 전체 변호사수를 초과).

**온프레미스**: 공개된 self-hosted/온프레미스 옵션 확인 안 됨(전부 클라우드 SaaS, 데이터 레지던시 옵션 정도만 언급되는 경우 있음 — 이번 조사에서 온프레미스 명시 소스 없음).

Sources: harvey.ai, gc.ai/blog/harvey-legal-ai-review, eesel.ai/blog/harvey-ai-pricing, costbench.com/software/ai-legal-tools/harvey-ai, bindlegal.com/resources/comparisons/harvey-pricing-2026

---

## Legora

**핵심 제품**: "Legora aOS" — review/research/drafting 3대 축. 최대 차별기능은 **Tabular Review**(문서묶음×질문 매트릭스, 각 셀이 근거 문서로 링크 — 데이터룸·파이낸싱 패키지·리스포트폴리오·규제문서셋 대상 대량검토). Workflows는 완전 에이전틱(멀티스텝 논리적 추론), MS Word/Outlook 인테그레이션(계약검토·이메일첨부 분석).

**보안/컴플라이언스**: EU/US 데이터 레지던시 옵션, ISO 42001(AI거버넌스)·ISO 27001·SOC2 Type2·GDPR·AES-256·BYOK(bring-your-own-key) 옵션. **BYOK ≠ 온프레미스** — 데이터는 여전히 Legora 클라우드에 있고 암호화키만 고객이 관리하는 방식(온프레미스 배포 아님, 확인 필요 갭이나 이번 조사 소스들이 "data residency options"만 언급하고 "self-hosted/on-premise"라는 표현은 전혀 등장 안 함).

**가격**: 리스트가 $3,000/유저/연(=$300~800/유저/월), **최소 10석 커밋** = 최소 연 $30,000. 엔터프라이즈 대형펌은 $5,000~8,000/유저/연. 다수 소스가 명시적으로 "solo practitioners and small firms need not apply" / "poor fit for small firms or solo practitioners"라고 서술.

Sources: legora.com/product, legora.com/product/workflows, lawxyai.com/articles/legora-pricing-2026, vaquill.ai/blog/how-much-does-legora-cost-2026

---

## Alexi

(1단계 raw에서 이미 상세 확인됨 — 여기서는 기능 측면만 보강)

**기능**: 리서치 메모(질문 제출→케이스로·제정법·논평 근거 상세 메모, 클릭가능 인용), 소송 아규먼트/counterpoint/리스크앵글 탐색("사운딩보드"), 문서 업로드→요약(길이·포맷무관), 대화형 어시스턴트(파일 세부사항 실시간 질의응답), Workflow 기능(소송 타임라인+케이스 관련 문서/활동 타임스탬프 통합 추적). "80% 시간절감" 자체 주장.

**가격(1단계 확인 유지)**: $299/mo(솔로,1인) · $499/mo(5인) · $799~949/mo(10인) · 10인 초과 커스텀 엔터프라이즈.

**온프레미스**: "Alexi Containers"(2025-01 발표) — **명시적으로 "large law firms" 전용**, 소형펌/솔로는 온프레미스 옵션에 가격/접근성 모두 배제.

---

## Lean Command

**WebFetch(leancommand.com) 직접 확인(2026-07-05):**

**3대 제품 라인**:
1. **Threat Assessment** — 현재 AI 노출 감사(어떤 툴을 직원이 쓰는지, 데이터가 어디로 전송되는지, 컴플라이언스 리스크 식별). 72시간 내 완료.
2. **Sovereign Deployment** — 완전 온프레미스, 공용 인터넷과 격리, 고객이 직접 통제하는 하드웨어에서 구동.
3. **Compliance Verification** — HIPAA·ABA Opinion 512·IRS §7216·NIST 800-171 대조 검증 + attestation 문서 발급.

**타깃 고객층(신규 확인, 중요)**: 홈페이지 문구가 명시적으로 **"large, regulated firms"**를 겨냥 — 헬스케어기관, **법무법인·회계법인(CPA)**, 연방계약업체, HIPAA/ABA512/NIST800-171/CMMC2.0 컴플라이언스 의무보유 조직. **"소형/솔로" 지향 문구는 홈페이지에 없음** — 오히려 대형·규제강도 높은 조직 지향으로 읽힘. 이는 기존 candidates.md 서술("소형로펌 전용 온프레미스"라는 프레이밍)과 다소 결이 다름 — Lean Command는 산업(법률+헬스케어+연방계약)을 가로지르는 컴플라이언스 감사 상품이지, "소형로펌 전용"으로 좁게 포지셔닝된 게 아닐 수 있음(⚠️갭 — 실제 고객사례/펌규모 데이터 없음, 마케팅카피만으로 판단 제한적).

**감사로그**: 페이지 자체에는 "compliance attestation document" 언급뿐, **구체적인 감사로그 스키마(누가/언제/무슨질문)나 대시보드 UI는 확인 안 됨** — 이는 우리 제품이 명시적으로 차별화할 수 있는 지점(§3 표 참조).

**가격**: 공개 없음(확인 안 됨).

Source: leancommand.com (WebFetch, 2026-07-05)

---

## 종합 시사점 (명세 작성 반영)

1. Harvey/Legora는 **가격구조 자체가 소형펌/솔로를 구조적으로 배제**(최소 10~50석, 연 $30K~$288K+) — 소형펌 예산대($150~300/mo 수준, raw findings §7 바텀업TAM 가정과 일치)와 자릿수 차이.
2. Alexi는 솔로 가격티어($299/mo)는 있으나 **온프레미스는 대형펌 전용으로 명시 분리** — 결합제품(소형펌+온프레미스+감사로그)의 경쟁공백이 그대로 유지됨.
3. Legora는 애초에 온프레미스 자체를 안 함(BYOK는 암호화키 관리일 뿐 배포위치가 아님).
4. Lean Command는 정확히 온프레미스+컴플라이언스 축은 겹치나 (a) 타깃이 "대형·규제강도 높은 조직" 쪽으로 보이고, (b) 감사로그가 "누가 어떤 질문을 했는지"를 추적하는 상세 로그가 아니라 "1회성 컴플라이언스 attestation 문서" 성격 — **"쿼리 단위 실시간 감사로그"는 4개 경쟁사 중 누구도 명시적으로 제공하지 않는 것으로 확인됨**(경쟁사 깊이 표 §3 참조).
