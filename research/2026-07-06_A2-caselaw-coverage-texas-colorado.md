# A2: CourtListener 판례 커버리지 정량 검증 — Texas / Colorado

**조사일**: 2026-07-06
**우선순위**: P1-BLOCKING 게이트 후속 (선행 조사: `2026-07-05_P1-1_caselaw-db-license.md`)
**목적**: 선행 조사가 명시한 갭 — "CourtListener 커버리지가 Texas/Colorado에서 실무상 충분한지 정량 검증 안 됨" — 을 닫기 위해, CourtListener REST API v4를 실제로 호출해 주(state)별 판례 건수·최신성을 확인하고, 각 주의 공식 통계와 대조함.
**상태**: 🟡 **주(state)별로 결론이 갈림 — Texas는 조건부 통과, Colorado는 미통과(추가 작업 필요)**

---

## 조사 방법

- CourtListener REST API v4(`https://www.courtlistener.com/api/rest/v4/search/`)를 API 키 없이 `curl`로 직접 호출 — **키 없이도 search 엔드포인트는 작동함을 확인**.
- `court=` 파라미터로 법원별 필터링, `filed_after`/`filed_before`로 연도별 카운트 추출, `order_by=dateFiled desc`로 최신 판례 확인.
- 공식 통계는 texcourts.gov / coloradojudicial.gov 웹서치 및 PDF 직접 접근 시도 (PDF는 403 차단되어 직접 fetch 실패 → 웹서치로 대체 확인, 아래 ⚠️ 표기).
- 접근일자: 전부 **2026-07-06**.

---

## 1. Texas

### 1.1 CourtListener 건수 (API 직접 호출 결과)

| 법원 | CL court code | 전체 누적 건수 | 최신 판례 날짜 | 오늘(2026-07-06) 대비 지연 |
|---|---|---|---|---|
| Texas Supreme Court | `tex` | 32,562건 | 2026-06-19 | **17일** |
| Texas Court of Criminal Appeals | `texcrimapp` | 73,259건 | 2026-07-02 | **4일** |
| Texas Courts of Appeals (14개 항소법원 통합 코드) | `texapp` | 494,400건 | 2026-07-02 | **4일** |

- 출처: `https://www.courtlistener.com/api/rest/v4/search/?q=&court=tex|texcrimapp|texapp&order_by=dateFiled desc` (직접 API 호출, 2026-07-06 접근)
- ⚠️ 가정: CourtListener는 텍사스 14개 항소법원(1st~14th District)을 개별 court code(`texapp1`~`texapp14`)로 분리하지 않고 `texapp` 단일 코드로 통합 관리하는 것으로 보임 (`texapp1`~`texapp13` 쿼리는 전부 0건, `texapp14`는 에러 반환 — 즉 개별 코드가 존재하지 않음). 따라서 위 494,400건은 14개 항소법원 **합산치**로 추정.

### 1.2 연도별 CourtListener 건수 (FY = 9/1~8/31, Texas 회계연도 기준)

| 법원 | FY2018 | FY2023 | FY2024 |
|---|---|---|---|
| `tex` (대법원) | - | 151건 | 152건 |
| `texapp` (항소법원 통합) | 12,370건 | 11,919건 | 10,731건 |
| `texcrimapp` (형사항소법원) | - | 448건 | - |

- 출처: CourtListener API, `filed_after`/`filed_before` 파라미터로 FY 구간 필터링 (2026-07-06 접근)

### 1.3 공식 통계와 대조

| 항목 | 공식 수치 | 출처 | CL 수치(동일 기간) | 비율 |
|---|---|---|---|---|
| TX Courts of Appeals 전체 의견(opinion) 건수, FY2018 | **9,909건** (민사·형사 합산, 실질적으로 항소가 "권리로서" 이루어지므로 모든 사건에 의견문 발급 의무) | 웹서치 결과 인용 — Texas 항소 관련 법률 블로그(정확한 1차 출처는 FY18 Annual Statistical Report로 추정, PDF 403 차단으로 직접 확인 불가) | 12,370건 | **125%** (CL이 공식치보다 높음) |
| TX Courts of Appeals 본안(merits) 의견, FY2018 | 6,540건 | 상동 | 12,370건 | 189% |
| TX Supreme Court 본안 처분(disposed on merits), CY2023 | **100건** (petition for review 86 + mandamus 11 + certified question 3) | 웹서치 결과 인용(Texas 항소법 블로그, SCOTX 통계 요약) | 151건(FY2023) | 151% |

- ⚠️ 가정: 공식 FY2023/FY2024 Annual Statistical Report 원문 PDF(`txcourts.gov/media/1459429/ar-statistical-fy23.pdf`, `.../1461502/ar-statistical-fy24.pdf`)는 **WebFetch/curl 모두 403 Forbidden으로 직접 열람 실패** (User-Agent 변경 시도에도 차단 유지). 따라서 FY2023/2024 공식 수치는 직접 대조하지 못했고, FY2018 수치(2차 출처 인용)로 대신 비교함. FY2018 비교에서 CL 건수가 공식 "발행 건수"보다 오히려 **더 많이** 나온 것은, CL이 사건당 의견문(opinion) 단위가 아니라 더 세분화된 문서 단위(동일 사건의 병합의견·재청구 명령 등 포함)로 카운트하기 때문일 가능성이 높음 — 즉 "공식 통계의 opinion 건수 정의"와 "CL search 결과 건수"의 계산 단위가 다를 수 있어 100% 동일선상 비교는 아님.
- 이 비교가 시사하는 바: **적어도 텍사스 항소법원·대법원에 대해서는, CourtListener가 공식 발행 규모를 과소포집하고 있다는 증거가 없고, 오히려 동일하거나 더 많은 레코드를 갖고 있음.**

### 1.4 최신성 결론 (Texas)

- 항소법원(`texapp`)·형사항소법원(`texcrimapp`)은 **오늘 기준 4일 전** 판례까지 확보 — 사실상 실시간에 가까움.
- 대법원(`tex`)은 **17일 지연** — 대법원은 판례 발행 빈도 자체가 낮아(연 100~150건) 절대적 지연폭이 크게 체감되지 않음.

---

## 2. Colorado

### 2.1 CourtListener 건수 (API 직접 호출 결과)

| 법원 | CL court code | 전체 누적 건수 | 최신 판례 날짜 | 오늘(2026-07-06) 대비 지연 |
|---|---|---|---|---|
| Colorado Supreme Court | `colo` | 29,595건 | 2026-06-29 | **7일** |
| Colorado Court of Appeals | `coloctapp` | 19,407건 | **2025-12-24** | **⚠️ 194일 (약 6.4개월)** |

- 출처: CourtListener API 직접 호출 (2026-07-06 접근)

### 2.2 Colorado Court of Appeals 연도별 CL 건수 (2015~2025)

| 연도 | CL 건수 |
|---|---|
| 2015 | 239 |
| 2016 | 331 |
| 2017 | 155 |
| 2018 | 172 |
| 2019 | 186 |
| 2020 | 154 |
| 2021 | 118 |
| 2022 | 100 |
| **2023** | **25** |
| 2024 | 203 |
| 2025 | 78 |

- 출처: CourtListener API `filed_after`/`filed_before` 연도 필터 (2026-07-06 접근)
- **⚠️ 중요 발견**: 2023년 25건의 날짜 분포를 표본 확인한 결과, 3월·6월·11월·12월에만 레코드가 존재하고 **1·2·4·5·7·8·9·10월 데이터가 통째로 비어 있음** — 이는 자연스러운 저(低)발행량이 아니라 **Free Law Project의 Juriscraper가 해당 기간 Colorado Court of Appeals 사이트를 스크레이핑하지 못한 실제 결측(outage)으로 강하게 의심됨**. (근거: `court=coloctapp&filed_after=2023-01-01&filed_before=2023-12-31&order_by=dateFiled asc` 결과 샘플, 2026-07-06 접근)

### 2.3 공식 통계와 대조

| 항목 | 공식 수치 | 출처 | 비교 |
|---|---|---|---|
| CO Court of Appeals 연간 총 의견 건수 (최근 연도 샘플) | **1,639건** (published 133 + unpublished 1,506) | 웹서치로 확인된 2차 출처(Colorado Lawyer지 "Colorado's Unpublished Opinion Database" 기사, coloradojudicial.gov 통계 인용) — 1차 Annual Statistical Report PDF는 미확인 | CL 2024년 건수(203) ÷ published-only 기준(133) ≈ **153%**; CL 2023년 건수(25) ÷ 133 ≈ **19%**; CL 2025년 건수(78) ÷ 133 ≈ **59%** |
| CO Supreme Court 연간 오피니언 건수 | ⚠️ 공식 수치를 찾지 못함 (검색 결과에 구체적 연간 총건수 없음) | - | CL 2023=42건, 2024=35건 — 미국 주 대법원 평균적 본안 처분 규모(연 40~100건)와 대체로 부합하는 수준으로 보이나 **공식 대조 불가** |
| CO Court of Appeals unpublished opinion 커버리지 | 연 ~1,506건(전체의 92%) | 상동 | CourtListener의 `coloctapp` 코드가 unpublished 다수를 포함하는지 불명 — 건수 규모상(연 100~300건대) **unpublished 대부분이 누락되었을 가능성이 높음** |

- ⚠️ 가정: Colorado Judicial Branch의 공식 Annual Statistical Report PDF(`content.leg.colorado.gov/.../judicial_fy2024_annual_statistical_report_final_final_0.pdf`)도 **WebFetch 403으로 직접 열람 실패**. 위 1,639건 수치는 1차 보고서가 아니라 이를 인용한 법조 매체 기사(Colorado Lawyer) 기반이며, 정확히 몇 회계연도 데이터인지 기사에서 명확히 특정되지 않음 — **연도 매칭 정밀도 낮음**.
- ⚠️ 가정: 2024년 CL 건수(203)가 published-only 기준(133)보다도 높게 나온 것은 실제 커버리지 개선이라기보다, **2023년 결측분이 뒤늦게 소급 스크레이핑되어 2024년 버킷으로 잘못 카운트됐을 가능성**(dateFiled는 실제 선고일 기준이므로 이 설명은 약하지만, 스크레이퍼가 특정 시점에 몰아서 백필했을 가능성은 배제 못함)도 고려해야 함 — 즉 연도별 CL 건수의 변동성 자체가 "판례 발행량 변화"가 아니라 "스크레이핑 안정성 문제"를 반영하는 것으로 보임.

### 2.4 최신성 결론 (Colorado)

- 대법원(`colo`)은 7일 지연 — 양호.
- **항소법원(`coloctapp`)은 194일(6.4개월) 지연 — 텍사스 항소법원(4일)과 극명하게 대비됨.** 소형펌이 실무에서 최근 6개월 내 판례를 검색하지 못한다는 뜻이므로, 이는 "실무상 충분"의 기준을 명백히 충족하지 못함.

---

## 3. Free Law Project 업데이트 주기 (Juriscraper)

- 공식 문서(`free.law/projects/juriscraper/`, GitHub `freelawproject/juriscraper`)에는 **"각 법원을 정확히 며칠 주기로 스크레이핑한다"는 공개된 SLA/주기표가 없음** — 스크레이핑 호출 주체는 CourtListener 자체 구현이며, Juriscraper는 라이브러리일 뿐 스케줄은 비공개.
- ⚠️ 가정: 따라서 이번 조사에서는 문서화된 주기 대신, **실제 최신 판례 날짜(위 1.1, 2.1 표)를 경험적 프록시로 사용**함. 결과적으로 텍사스 항소법원·형사항소법원은 4일 지연(사실상 실시간 수준)인 반면, 콜로라도 항소법원은 194일 지연으로 **동일 플랫폼 내에서도 법원별 스크레이핑 안정성 편차가 매우 크다**는 것이 이번 조사의 핵심 발견.
- 출처: `https://free.law/projects/juriscraper/`, `https://github.com/freelawproject/juriscraper` (2026-07-06 접근)

---

## 4. 커버리지 비율 종합 (숫자 요약)

| 주 | 법원 | 커버리지 비율 추정 | 최신성 지연 | 신뢰도 |
|---|---|---|---|---|
| Texas | Supreme Court | ~151% (공식 본안처분 대비 CL 건수, 정의 불일치 있음 ⚠️) | 17일 | 중간 (2차 출처 비교) |
| Texas | Courts of Appeals(14개 통합) | ~110~189% (공식 opinion 발행 건수 대비, FY2018 기준) | 4일 | 중간 (FY2018만 직접 대조 가능, FY23/24 PDF 403 차단) |
| Texas | Court of Criminal Appeals | ⚠️ 공식 대조 불가 (수치 미확보) | 4일 | 낮음 |
| Colorado | Supreme Court | ⚠️ 공식 대조 불가 (수치 미확보), CL 연 35~42건은 타주 평균 범위 내 | 7일 | 낮음 |
| Colorado | Court of Appeals | **~19~153%로 연도별 극심한 변동**(published-only 기준), unpublished(연 1,506건, 전체의 92%)는 **대부분 미커버로 추정** | **194일(6.4개월)** | 중간 (스크레이핑 결측 직접 확인됨) |

---

## 5. 최종 판정

### Texas: 🟢 조건부 통과 (실무상 충분 — 단, "동일 정의 비교"의 정밀도 한계 있음)

**근거**:
1. CourtListener가 확보한 텍사스 대법원·항소법원 판례 건수는 확인 가능한 모든 비교 구간(FY2018)에서 공식 발행 건수를 **밑돌지 않고 오히려 웃돎** (125~189%) — 과소포집의 증거가 없음.
2. 최신성이 **4~17일**로, 소형펌이 "최근 몇 주 내" 판례를 놓칠 위험이 낮음.
3. 남은 리스크는 "공식 opinion 정의 vs CL 레코드 단위"가 정확히 일치하는지 100% 확인 못한 것(⚠️, PDF 403 차단으로 FY23/24 1차 자료 미확인)뿐 — 이는 커버리지 부족의 증거가 아니라 **측정 방법론의 정밀도 한계**.

### Colorado: 🔴 미통과 (실무상 불충분 — 추가 조치 없이는 런칭 불가)

**근거**:
1. 항소법원(Court of Appeals) 판례가 **6.4개월 지연** — 텍사스(4일)와 50배 이상 차이. 소형펌 리서치 도구가 반년 전 판례까지만 검색된다면 최신 판례법 변경(특히 가족법·형사·부동산 등 회전율 높은 실무 분야)을 놓칠 실질적 위험이 있음.
2. 2023년 한 해 동안 **8개월치 데이터가 통째로 결측**된 정황이 직접 확인됨 — 이는 우연한 저발행이 아니라 스크레이퍼 안정성 문제로, "다른 연도에도 유사한 결측이 반복될 수 있다"는 구조적 리스크를 시사.
3. 콜로라도 항소법원 판례의 **92%(연 1,506건)를 차지하는 unpublished opinion**이 CourtListener에 충분히 반영되고 있다는 근거가 없음(연간 CL 건수 25~331건 자체가 published 기준치 133건과 비슷하거나 밑도는 해가 다수) — 즉 대부분의 실제 판례 문서가 로컬 미러에 없을 가능성이 높음.

### 선행 조사(P1-1)의 Blocking Gate 판정에 대한 영향

- 기존 판정: 🔴 FAILED (전면), 이후 재조사로 🟡 조건부 완화 — "주별 정량 검증 선행 필요"로 유보.
- **이번 조사로 게이트를 완전히 닫지는 못하지만, 유의미하게 세분화됨**:
  - **Texas 단독 출시(v1 MVP)라면 이 블로킹 게이트는 사실상 해제 가능** — CourtListener 미러만으로 텍사스 항소심 판례 리서치는 실무상 충분한 커버리지·최신성을 갖춘 것으로 판단됨(2차 출처 기반 비교의 정밀도 한계는 남지만, 방향성은 명확히 "충분" 쪽).
  - **Colorado를 초기 출시 후보에 포함하려면 게이트가 여전히 열려 있음(FAILED 유지)** — CourtListener 단독 미러로는 부족하며, (a) Colorado Judicial Branch의 자체 공개 판례 아카이브(2024년 3월 신설된 unpublished opinion 포함 아카이브, `coloradojudicial.gov` 산하 `research.coloradojudicial.gov`)를 보조로 직접 스크레이핑하거나, (b) 콜로라도는 v1에서 제외하고 v2 이후로 순연하는 결정이 필요.
- **권고**: "Texas 우선 단일 주 출시" 전략으로 MVP 범위를 좁히면 P1-1의 블로킹 게이트를 텍사스에 한해 해제하고 개발 착수 가능. 콜로라도는 별도 데이터 엔지니어링 작업(공식 아카이브 보조 수집)이 선행되지 않는 한 동시 출시 대상에서 제외 권고.

---

## 6. 남은 갭 / 다음 액션

1. **⚠️ 1차 공식 자료 미확인**: `txcourts.gov`, `content.leg.colorado.gov`의 Annual Statistical Report PDF가 자동화 도구(WebFetch/curl) 접근 시 403을 반환함 — 사람이 직접 브라우저로 다운로드하여 FY2023/FY2024 텍사스 수치와 콜로라도 정확한 회계연도 수치를 재확인 필요.
2. **콜로라도 unpublished opinion 실제 반영률 확인**: `coloradojudicial.gov`가 2024년 신설한 자체 unpublished opinion 아카이브와 CourtListener `coloctapp` 레코드를 직접 대조(예: 특정 월의 사건번호 리스트 비교)하는 정밀 검증 필요.
3. **텍사스 개별 항소법원(1st~14th District)별 편차 확인**: 현재 CL이 14개 법원을 단일 코드로 통합 관리하는 것으로 보이는데, 특정 관할(District)만 유독 커버리지가 낮을 가능성은 이번 조사에서 배제하지 못함.
4. **trial court(1심) 커버리지는 이번 조사 범위 밖**: 이번 조사는 항소법원·최고법원(binding precedent 생성 법원)에 한정됨 — 소형펌이 필요로 하는 1심 판결/명령문은 CourtListener가 원천적으로 거의 커버하지 않으므로(PACER 연동 지역 제외) 별도 갭으로 인지 필요.

---

*이 조사는 CourtListener REST API v4 직접 호출(curl) + WebSearch/WebFetch로 수행됨. 공식 1차 통계 PDF 다수가 자동화 접근을 차단하여 일부 수치는 2차 출처(언론·블로그 인용)에 의존했으며, 해당 부분은 모두 ⚠️로 표시함.*

**작성**: AI 조사 에이전트
**검증 상태**: 중간~높음 (CourtListener API 실측치는 신뢰도 높음; 공식 통계 대조치는 일부 2차 출처 의존으로 중간)
**마지막 업데이트**: 2026-07-06
