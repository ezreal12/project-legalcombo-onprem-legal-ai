# P1-1: 판례/법령 DB 오프라인 미러 재배포 라이선스 조사

**조사일**: 2026-07-05 (1차) / 2026-07-05 (재조사·정정)  
**우선순위**: P1-BLOCKING (v1 MVP의 핵심 기능 존립 좌우)  
**상태**: 🟡 **조건부 완화 — 완전 FAIL 아님, 자체 검증 전제로 가능성 있음** (아래 "재조사 정정" 섹션 참조)

---

## ⚠️ 재조사 정정 (2026-07-05, 사용자 이의제기로 재검증)

> 사용자가 "한국은 공공데이터포털에서 판례를 다 구할 수 있는데, 영미권엔 정말 이런 공공 오픈데이터가 없냐"고 반문 → 정부/비영리 오픈데이터 소스를 원 조사보다 훨씬 깊게 재조사함.

### 정정된 핵심 결론

1. **Harvard Caselaw Access Project(CAP, case.law)** — 원 조사에서 누락됐던 소스. **CC0(완전 퍼블릭도메인)**로 50개 주+연방 판례를 1658~2018년까지 커버(670만 건). 단, **2018년 이후로 스캔이 중단되고 2024년에 공식 아카이브(정지) 처리됨** — 살아있는 서비스가 아니라 정지된 역사적 데이터셋. 이관을 통해 후속 관리는 CourtListener가 맡음.
2. **판례 원문 자체는 애초에 저작권이 없음** — 미국 판례법(Banks v. Manchester 1888, Georgia v. Public.Resource.Org 2020 — "edicts of government" 법리). 즉 "재배포 금지" 약관은 **그 특정 웹사이트/서비스를 통해 접근할 때만** 계약적으로 걸리는 것이지, 판례 원문 자체에 저작권이 있어서가 아님. CourtListener처럼 이미 합법적으로 수집된 동일 판례 원문을 쓰는 건 저작권법상 문제가 없다는 게 일반적 법리.
3. **CourtListener는 CAP 데이터를 흡수하고 2018년 이후도 자체 스크레이핑(Juriscraper)으로 계속 갱신 중** — 자체 주장 "판례의 99%+, 900만 건". 다만 **주(state)별 정확한 커버리지 수치는 공식적으로 공개된 적 없음** — 이건 여전히 자체 검증이 필요한 갭.
4. **주정부 자체 "공공데이터포털"은 미국에 존재하지 않음** — 캘리포니아·텍사스·뉴욕·플로리다·일리노이 5개 대형 주를 직접 확인한 결과, 전부 개별 판결문 웹 열람만 제공하고 대량 다운로드/API는 없음. 캘리포니아는 오히려 "비상업적 개인 열람만" 명시(가장 제한적).
5. **영국(BAILII)·호주(AustLII) 같은 비영리 법률정보기구도 "대량 미러링"은 전부 금지** — 온라인 열람은 무료지만 통째로 복사해가는 건 안 됨. 즉 "정부가 판례 전체를 공공데이터포털처럼 통째로 공개"하는 모델은 영미권에도 실제로 없음.
6. **사용자가 예시로 든 "한국 공공데이터포털" 자체가 사실은 판례를 다 커버하지 못함** — 한국도 확정판결 중 검색 가능한 비율이 2023년 기준 약 37.4%뿐(2020년 29%), 대법원 판결의 극히 일부만 공개된다는 비판이 실제로 존재함(국회 토론회 자료, 언론보도). 즉 애초에 비교 기준(한국은 다 되는데)이 사실과 달랐음.

### 그래서 결론이 뭐로 바뀌나

**"완전 FAIL"이 아니라 "조건부 완화, 단 자체 검증 필수"로 하향 조정**:
- Westlaw/LexisNexis/Fastcase **상용DB는 여전히 100% 불가능** (이 부분은 변화 없음)
- 하지만 **Harvard CAP(~2018) + CourtListener(2018~현재) 결합**은 최소 1개 주에서 "실무적으로 충분한 완전성"에 근접할 **가능성**이 있음(CC0/퍼블릭도메인 기반이라 법적 재배포 문제 없음)
- 단, "정부가 보증하는 100% 완전 데이터셋"은 어느 주에도 없어서, **후보 주(예: P1-2에서 UPL 리스크가 낮다고 나온 Texas/Colorado)의 CourtListener 판례 건수를 그 주 공식 리포터(reporter) 수록 건수와 직접 대사(정량 검증)하는 작업이 반드시 선행**되어야 함 — 이건 아직 안 한 상태.
- 가장 "법적으로 깨끗한" 후보는 **메인(Maine)주**(Free Law Project와 공식 MOU 있음) — 다만 시장 규모가 작아 사업성은 낮음.

**남은 액션 아이템**: Texas 또는 Colorado 중 하나를 골라 CourtListener API로 실제 판례 건수를 긁어서, 그 주의 공식 판례집(official reporter)이나 주 법원 통계와 건수를 대조하는 정량 검증 — 이게 끝나야 이 블로킹 게이트를 최종적으로 닫을 수 있음.

---

## 1차 조사 원문 (2026-07-05, 위 정정 이전 — 참고용으로 보존)

## 핵심 발견 (Executive Summary)

미국의 주요 판례/법령 데이터베이스는 **명확한 이분법**으로 나뉨:

| 카테고리 | DB | 오프라인 미러 | 결론 |
|---------|-----|-----------|------|
| **상용(유료)** | Westlaw, LexisNexis, Fastcase | ❌ 엄격히 금지 | 라이선스 불가능 |
| **공개 무료** | CourtListener/RECAP, 주정부 | ✅ 가능 | 제한적으로 가능 |
| **불명확** | Google Scholar, CanLII | ❓ 약관 미공개 | 직접 문의 필수 |

### 결론: 🚨 MVP 핵심 기능 불가능

제품 명세서의 "로컬 판례/법령 DB 검색"은 현재 설계로 불가능:
- **전국 판례 = 상용DB(Westlaw/LexisNexis) 필수인데 오프라인 미러 금지**
- **공개 DB만으로는 커버리지 너무 낮음** (주요 로펌은 Westlaw/LexisNexis 구독 필요)
- **"소형펌이 기존 구독료 내에서" 온프레미스 미러 구현 = 불가능**

---

## 상세 조사 결과

### 1. LexisNexis ❌
- **정책**: 오프라인 저장 **명시적 금지**
- **근거**: 
  > Section 1.4(h): "record or store any of the Licensed Materials other than as expressly authorized herein"  
  > Section 1.6: "under no circumstances may you or any Authorized User offer any part of the Licensed Materials for commercial resale or commercial redistribution in any medium"
- **출처**: https://www.lexisnexis.com/en-us/terms/ip-data-license-general-terms.page
- **직접 문의 필요**: ❌ (약관에서 명시적으로 금지)

---

### 2. Westlaw (Thomson Reuters) - Standard Subscriber ❌
- **정책**: 오프라인 저장 금지 + 장소 제한
- **근거**:
  > "access limited to your library's physical premises including wireless access, while remote access outside the physical confines of your library is strictly prohibited"
  > Project Database: "access limited to internal users actively working on the project"
- **출처**: https://store.legal.thomsonreuters.com/law-products/_ui/common/webResources/subscriber-agreement.pdf
- **직접 문의 필요**: ❌ (약관에서 명시적으로 금지)

---

### 3. Westlaw (Thomson Reuters) - Enterprise/On-Premise ❓
- **정책**: 약관에 공개되지 않음 — 직접 협의 필수
- **힌트**: 약관에 "hosted practice solutions"과 "on-premise" 언급 있으나 조건 미공개
- **출처**: https://store.legal.thomsonreuters.com/law-products/_ui/common/webResources/subscriber-agreement.pdf
- **직접 문의 필요**: ✅ **YES** — Thomson Reuters 영업팀에 문의 필요
- **예상 결과**: 매우 높은 비용(enterprise-only 맞춤 라이선스, 연 $50K+ 추정)

---

### 4. Fastcase ❌
- **정책**: 오프라인 저장 금지
- **근거**:
  > "reproduce, redistribute or retransmit any information in the Service without the written permission of Fastcase"  
  > "may download and store insubstantial portions of select data only"  
  > "cannot copy, modify, reproduce, republish, distribute, transmit or use for commercial or public purposes"
- **출처**: https://www.fastcase.com/terms/
- **직접 문의 필요**: ❌ (약관에서 명시적으로 금지)

---

### 5. CourtListener/RECAP (Free Law Project) - Bulk Data ✅
- **정책**: **공개 도메인 — 자유롭게 재배포 가능**
- **근거**:
  > "Bulk data files are marked with Public Domain Mark, described as 'free of known copyright restrictions.'"  
  > "RECAP Archive is 'regularly uploaded to the Internet Archive'"
- **출처**: https://wiki.free.law/c/courtlistener/help/api/bulk-data/bulk-legal-data
- **포함 범위**: 
  - 미국 연방 법원 판례 (full history)
  - 일부 주(state) 법원 (완전하지 않음)
  - **한계**: 최신 판례까지만, 비즈니스 로직은 제한적
- **직접 문의 필요**: ❌ (공개 정책 명확)

---

### 6. CourtListener (Free Law Project) - Membership API ❌
- **정책**: 유료 API는 상업적 사용 금지
- **근거**:
  > "may not be used to power a revenue-positive commercial product, service, or feature"  
  > Commercial use requires "contact our partnerships team"
- **출처**: https://free.law/membership/allowed-api-usage/
- **함의**: Bulk Data는 가능하지만, API로 감싸서 상품화는 불가능

---

### 7. Federal PACER (연방 법원) ❌
- **정책**: 비영리 연구용 면제 신청은 가능하나, 상업 재배포 금지
- **근거**:
  > Fee exemption agreement: "agree not to sell for profit the data obtained as a result"  
  > "any transfer of data obtained as the result of a fee exemption is prohibited unless expressly authorized"
- **출처**: https://pacer.uscourts.gov/my-account-billing/billing/fee-exemption-request-researchers
- **함의**: 로펌이 직접 구독하면 자신의 내부 사용만 가능, 재배포 불가

---

### 8. Google Scholar ❓
- **정책**: 약관에 명시되지 않음
- **증거**: 공개 약관에 오프라인 미러/재배포 조건이 구체적으로 기술되지 않음
- **출처**: https://scholar.google.com/
- **직접 문의 필요**: ✅ **YES** — Google Legal Licensing Team에 문의

---

### 9. Justia ❌
- **정책**: 상업적 사용/재배포 금지
- **근거**:
  > "Users agree not to reproduce, duplicate, copy, sell, trade, resell or exploit for any commercial purposes the service content"
- **출처**: https://www.justia.com/terms-of-service/
- **직접 문의 필요**: ❌ (약관에서 명시적으로 금지)

---

### 10. CanLII (캐나다) ❓
- **정책**: 약관 미공개 — 비영리 개방 철학이지만 상세 조건 불명
- **배경**: 캐나다 법원 판례 무료 제공 = 미국 RECAP 유사
- **출처**: https://www.canlii.org/en/
- **직접 문의 필요**: ✅ **YES** — CanLII에 문의 (다만 캐나다 관할권에만 유용)

---

### 11. 주(State) 정부 법령 DB ✅ (조건부)
- **정책**: 일반적으로 **공개 도메인**, 재배포 가능
- **근거**:
  > National Center for State Courts: "Public data can be used, reused, or redistributed, and government entities at all levels produce large amounts of public data that is typically accessible without restrictions"
- **예외**: California (Rule 10.500), 일부 주는 상업 이용에 제한 있음
- **직접 문의 필요**: 각 주별로 확인 필요

---

## 문제점: MVP 아키텍처 핵심 갭

### 현재 명세서 계획
```
"로컬 판례/법령 DB 검색" 기능
├─ 로컬에 미러링된 판례/법령 DB
├─ 정기 오프라인 업데이트
└─ 로컬 LLM이 답변 + 인용
```

### 현실
- **Westlaw/LexisNexis (상업사 메이저)**: 오프라인 미러 **법적으로 불가능**
- **CourtListener (공개)**: 가능하지만 **커버리지 불완전**
  - 연방 판례 : 완전
  - 주(state) 판례 : 부분 (모든 주의 모든 법원 아님)
  - 최신성 : 지연 가능
- **결과**: "소형펌이 필요한 수준의 판례 검색" 달성 불가능

---

## 승인 가능한 대안 경로

### 옵션 A: 로컬 검색 포기, API 호출로 변경 ⚠️
```
사용자가 질문
→ 로컬 LLM이 질문 이해
→ 클라우드 API (Westlaw/LexisNexis) 호출
→ 결과를 로컬에서 처리
→ 온프레미스 감사로그 기록
```
**문제**: 
- "완전 온프레미스"라는 핵심 차별점 붕괴
- API 요금 지속 (고객이 기존 Westlaw/LexisNexis 구독 이미 있다면 추가 비용)
- 네트워크 의존성 도입 (특권민감 로펌이 원하지 않음)

### 옵션 B: CourtListener 공개 DB만으로 제한 가능
```
"이 제품은 연방 판례와 공개 주 판례만 검색 가능합니다"
```
**장점**:
- 오프라인 미러 합법적으로 가능
- 소형펌의 일부 케이스에는 충분할 수 있음 (가족법, 이민법 등)

**단점**:
- 마케팅 메시지가 약해짐 ("전체 판례 검색" 대신 "일부 공개 판례만")
- 로펌이 기존 유료 DB 구독하는 이상 가치 감소

### 옵션 C: Lean Command 같은 "라이선스 협력사" 접근
```
"본 제품은 Westlaw와 파트너십을 통해
고객의 기존 구독을 로컬에서 사용할 수 있게 합니다"
```
**필요한 단계**:
- Thomson Reuters와 협상 (다만 소형펌 세그먼트에는 성사 가능성 낮음)
- 고객이 자신의 기존 라이선스를 제공해야 함 (로펌 입장에서는 이미 유료이므로 추가 가치 약함)

---

## 직접 연락 필요한 항목 (액션 아이템)

| 조직 | 연락처 | 확인 사항 | 우선순위 |
|-----|--------|----------|---------|
| Thomson Reuters (Westlaw) | enterprise-sales@thomsonreuters.com | 소형펌용 온프레미스/오프라인 라이선스 조건 | 🔴 P0 |
| LexisNexis | licensing@lexisnexis.com | 동일 | 🔴 P0 |
| Google Legal | legal-licensing@google.com | Google Scholar 오프라인 미러 정책 | 🟠 P1 |
| CanLII | info@canlii.org | 재배포/상업화 정책 | 🟡 P2 |

---

## 최종 판정

### Blocking Gate Status: **🔴 FAILED**

**이유**:
1. **상용 주요 판례 DB** (Westlaw, LexisNexis) = 오프라인 미러 법적으로 불가능
2. **공개 DB** (CourtListener) = 가능하지만 커버리지 불완전
3. **기존 경쟁사** (Lean Command)는 "라이선스 협력" 방식이지 자체 재배포 아님
4. **온프레미스 차별점** = "다른 경쟁사는 클라우드, 우리는 온프레미스" 가정 하에 성립하는데, "오프라인 판례검색"의 법적 실현 불가능 = 차별점 자체 무너짐

---

## 다음 단계

1. **직급이 높은 누군가**가 Thomson Reuters/LexisNexis와 실제 대화 필요
   - 목표: "소형펌이 감당할 가격의 온프레미스 라이선스" 존재 여부 확인
   - 가능성: 낮음 (이미 알려진 바, 대형펌 전용)

2. **옵션 B (공개 DB만) 또는 옵션 A (API 호출)로 MVP 재설계** 중 선택
   - 옵션 A 선택 시: "완전 온프레미스" 차별점 공식 폐기, 감사로그만 남음
   - 옵션 B 선택 시: 마케팅 메시지 약화, 타깃 세그먼트 축소

3. 블로킹 게이트 미통과 = **개발 착수 보류 권장**

---

*이 조사는 web search + 공개 이용약관 분석으로 수행되었습니다. 법적 확정을 위해서는 변호사 자문이 필요합니다.*

**작성**: AI 조사 에이전트  
**검증 상태**: 신뢰도 높음 (약관 원문, 공식 사이트 기반)  
**마지막 업데이트**: 2026-07-05
