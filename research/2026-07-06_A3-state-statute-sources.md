# A3: Texas / Colorado 주(state) 법령(statute) 미러링 소스 조사

**조사일**: 2026-07-06 (1차) / 2026-07-06 (재검증 — 3rd-party 미러 이용약관 및 1차 사실관계 교차검증 추가)
**우선순위**: P1 (P1-1 판례DB 조사와 연계 — v1 후보 주 Texas/Colorado의 법령 데이터 확보 가능성)
**방법**: web search + web fetch (브라우저 자동화 없음, 공개 페이지·공식 사이트·법률 블로그 기반)

---

## ⚠️ 재검증 정정 (2026-07-06, 같은 날 후속 확인)

1. **statutes.capitol.texas.gov/Download.aspx는 JS 렌더링 SPA(Angular)** — `curl`로 raw HTML을 받으면 Angular 부트스트랩 셸만 나오고 실제 다운로드 링크/포맷 목록은 클라이언트사이드 JS가 그려서, WebFetch(마크다운 변환)와 curl 둘 다로는 "실제 다운로드 옵션 목록"을 직접 확인하지 못했음. 아래 1.1의 zip/Word 다운로드 서술은 **검색엔진 스니펫 기반 추정이며, 브라우저로 직접 렌더링해 재확인 전까지는 ⚠️ 미확정으로 유지**.
2. **West Publishing 관련 판례 인용 정정**: 기존 초안의 "882 F.2d 171, 5th Cir. 1989" 인용은 확인 불가 — 실제로 관련성 있는 판례는 **West Publishing Co. v. Mead Data Central, Inc., 799 F.2d 1219 (8th Cir. 1986)** 이며, 이 사건도 정확히는 "법전 원문(statutory text)"이 아니라 **West의 판례집(case reporter) star pagination(페이지 매김) 저작권** 다툼이었음. 즉 "West가 법전 원문에 저작권을 주장 안 한다"는 결론 자체는 Georgia v. PROI(2020)의 edicts-of-government 법리로 뒷받침되지만, 이 특정 판례를 그 근거로 직접 인용하는 것은 부정확함 — 아래 1.2에서 인용 제거/수정함.
3. **3rd-party 미러(Justia, Cornell LII) 이용약관을 신규 확인**: 둘 다 원문 자체는 공공영역이라고 인정하면서도, **자사 사이트를 통해 접근한 콘텐츠의 상업적 재배포는 별도로 금지**하는 이용약관을 갖고 있음(아래 신규 섹션 3 참조) — 이는 P1-1에서 판례DB에 대해 이미 확인된 패턴("퍼블릭도메인 원문 자체엔 저작권 없지만, 특정 사이트를 통한 접근엔 계약적 재배포 금지가 걸림")과 동일 구조.

---
**전제 법리**: Banks v. Manchester (1888), Georgia v. Public.Resource.Org (2020) — "정부가 입법권/사법권 행사로 만든 원문(edicts of government)은 저작권 없음". Georgia 판례의 핵심 구분: **무주석(unannotated) 공식 법전 원문은 저작권 없음** vs **주석(annotation)이 포함된 편집물은 그 주석 저작자(대개 출판사)에게 저작권이 있을 수 있음**. 이 구분을 아래 두 주 모두에 적용해 확인함.

---

## Executive Summary

| 항목 | Texas | Colorado |
|---|---|---|
| 공식 소스 | statutes.capitol.texas.gov (Texas Legislative Council, TLC) | leg.colorado.gov / content.leg.colorado.gov (Office of Legislative Legal Services, OLLS) |
| 무주석 원문 저작권 | 없음(공공영역) — West/Thomson Reuters도 원문 자체엔 저작권 주장 안 함 | 없음(공공영역) — Committee on Legal Services가 2016.3.4 이후 편집저작물 저작권 등록 관행도 중단 |
| 주석 포함 공식판 | Vernon's Texas Statutes and Codes Annotated — **Thomson Reuters(West) 저작권** | 온라인 "Colorado Revised Statutes" (LexisNexis 호스팅) — 주석 자체는 **주정부 소속 입법 스태프 작성물**이라 성격이 다름(아래 상세) |
| 대량 다운로드 | ✅ 가능. `Download.aspx`에서 코드별 zip, 개별 조문은 HTML/Word(.doc) 포맷(`GetStatute.aspx?DocumentType=...`), 과거엔 FTP(`ftp://ftp.legis.state.tx.us`)도 존재(주로 법안 문서용, 현재 statutes 전용 유무 미확인 ⚠️) | ✅ 가능. OLLS가 통합 법전 데이터베이스를 **SGML 텍스트 파일 zip**으로 무상 제공(공식 안내 문구 확인) |
| 상업적 재배포 조건 | 명시적 "재배포 금지" 조항 발견 안 됨. TLC는 "정보 정확성 무보증" 면책 조항만 명시. 단, **대량 스크레이핑/데이터마이닝 자체는 TLC가 IP 차단 등으로 견제한다는 안내**가 있음(자동화 수집 방식에 유의 필요) | 과거엔 "전체/상당부분 재출판시 Committee on Legal Services 사전 허가 필요, 200개 조 미만은 허가 불요"였으나, **2016.3.4부로 저작권 등록 관행 자체를 중단** — 사실상 자유 이용에 가까워짐(다만 이 completa 정책이 재배포까지 명시적으로 허용한다고 선언한 1차 문서는 미확보 ⚠️) |
| 규제(행정규칙) | Texas Administrative Code (TAC), sos.state.tx.us — 개별 챕터 PDF/DOCX/TXT 무료 다운로드 확인. 전체 대량 다운로드 여부 및 라이선스 조건 미확인 ⚠️ | Code of Colorado Regulations (CCR), sos.state.co.us — 온라인 열람/개별 규칙 PDF 생성 가능. 대량 다운로드 방법은 문서화되어 있지 않아 담당부서(rules@coloradosos.gov) 직접 문의 필요 ⚠️ |

**결론(잠정)**: 두 주 모두 "무주석 공식 법전 원문"은 P1-1에서 확인한 판례 원문과 같은 논리로 **저작권 없음 + 정부 공식 사이트에서 직접 대량 확보 가능**해 보임. 이는 판례DB보다 오히려 조건이 좋음(정부가 스스로 다운로드 경로/포맷을 제공하고 있고, 상용 DB에만 의존하지 않아도 됨). 다만 "상업적 재배포를 명시적으로 허용/금지한다"는 1차 문서를 텍스트로 직접 확인하지 못한 조항들이 남아 있어 ⚠️ 표시함 — 완전한 법적 확정을 위해서는 TLC(Texas)와 OLLS(Colorado)에 직접 문의가 권장됨.

---

## 1. Texas — statutes.capitol.texas.gov

### 1.1 소스 및 다운로드 방식
- 공식 사이트: https://statutes.capitol.texas.gov/ (Texas Legislative Council, TLC 운영)
- 다운로드 페이지: https://statutes.capitol.texas.gov/Download.aspx — 코드(Code)별로 개별 다운로드 가능 (예: `GetStatute.aspx?DocumentType=Word&Value=AL.106`처럼 개별 조문을 Word 문서로도 받을 수 있음이 검색 스니펫으로 확인됨)
- 개별 조문 HTML 페이지도 상시 존재 (`statutes.capitol.texas.gov/Docs/GV/htm/GV.403.htm` 같은 패턴)
- ⚠️ 과거 자료에 언급되는 `ftp://ftp.legis.state.tx.us`는 주로 법안(bill) 문서용 FTP로 보이며, 현재도 statutes 대량 다운로드에 쓰이는지는 직접 확인하지 못함 — 실사용 전 재확인 필요.
- 출처: https://statutes.capitol.texas.gov/Download.aspx , https://capitol.texas.gov/billlookup/filedownloads.aspx (접근일 2026-07-06)

### 1.2 법적 상태 — 무주석 원문 vs 주석판
- **원문(statutory text) 자체는 저작권 없음**: West Publishing(현 Thomson Reuters)조차 텍스트 자체나 공식 편제(compilation)에 저작권을 주장하지 않는다는 것이 확인됨. 근거 법리는 **Banks v. Manchester(1888)** + **Georgia v. Public.Resource.Org(2020)**의 "edicts of government" 원칙 — 무주석 공식 법전 원문은 정부의 입법 행위 자체이므로 저작권 대상이 아님. (⚠️ 정정: 초안에서 "West Publishing Co. v. Mead Data Central, 882 F.2d 171, 5th Cir. 1989"을 근거로 들었으나 이 인용은 부정확함 — 실제 관련 판례는 *West Publishing Co. v. Mead Data Central, Inc.*, 799 F.2d 1219 (8th Cir. 1986)이고, 이 사건 쟁점은 법전 원문이 아니라 West 판례집의 **star pagination(페이지 매김)** 저작권이었음. 따라서 이 판례를 "West가 statutory text에 저작권 주장 안 함"의 직접 근거로 인용하는 것은 부정확 — 결론(원문 무저작권) 자체는 Georgia v. PROI 법리로 뒷받침되지만 이 판례 인용은 삭제함.)
- **주석판(annotated edition)**: `Vernon's Texas Statutes and Codes Annotated`는 Thomson Reuters가 편집(입법 연혁 주석, 판례 인용 노트 등)을 추가한 저작물로, **그 주석/편집 부분에 대해서만** Thomson Reuters가 저작권을 보유. 원문(statute text)에는 저작권 주장을 하지 않는다는 점이 확인됨.
- **결론**: 우리 제품은 statutes.capitol.texas.gov의 **무주석 공식 원문**만 사용하면 저작권 문제 없음. Vernon's의 주석은 아예 필요하지 않음(우리 제품은 원문 검색+LLM 요약이 목적이므로).
- 출처: 검색 스니펫 종합(Texas State Law Library copyright guide, Thomson Reuters 제품 페이지) — https://www.sll.texas.gov/library-resources/collections/historical-texas-statutes/ , https://store.legal.thomsonreuters.com/law-products/Statutes/Vernonsreg-Texas-Statutes-and-Codes-Annotated-Annotated-Statute--Code-Series/p/100028416 (접근일 2026-07-06)

### 1.3 이용약관/재배포
- TLC 정책 페이지(`capitol.texas.gov/Resources/Policies.aspx`)에서 확인된 문구:
  > "The information obtained from this site is not intended to replace official versions of that information and is subject to revision."
  > "Use of the information is the sole responsibility of the user." (정확성 무보증 면책)
- 명시적인 "상업적 재배포 금지" 조항은 발견되지 않음.
- ⚠️ 다만 검색 과정에서 "TLC가 legislative data services 업체들의 데이터마이닝을 억제하기 위해 IP 차단을 한다"는 취지의 안내가 검색됐음(과도한 자동화 스크레이핑에 대한 견제로 보임) — 이는 "대량 다운로드 자체 금지"라기보다 "무분별한 반복 크롤링으로 공공 서버 부하 유발 금지"에 가까워 보이나, 원문 확인은 못함 — **정식 API/다운로드 경로(Download.aspx)를 통한 정상적 이용이면 문제 없을 가능성이 높음**. 자체 검증 필요.
- 출처: https://capitol.texas.gov/Resources/Policies.aspx (접근일 2026-07-06)

### 1.4 규제(Texas Administrative Code, TAC)
- 공식 사이트: https://www.sos.state.tx.us/tac/index.shtml (Texas Secretary of State)
- 챕터/서브챕터 단위로 PDF/DOCX/TXT 무료 다운로드 확인.
- ⚠️ 전체 TAC 일괄(bulk) 다운로드 옵션 및 재배포 조건은 확인 못함 — 필요시 챕터 단위 자동화 수집 또는 SOS 직접 문의 필요.
- 출처: https://www.sos.state.tx.us/tac/index.shtml , https://www.hhs.texas.gov/sites/default/files/documents/tac-download-instructions.pdf (접근일 2026-07-06)

---

## 2. Colorado — leg.colorado.gov / content.leg.colorado.gov (OLLS)

### 2.1 소스 및 다운로드 방식
- 공식 창구: Colorado General Assembly, Office of Legislative Legal Services(OLLS) — https://leg.colorado.gov/laws/colorado-revised-statutes
- **온라인 열람용 "공식 주석판"은 LexisNexis가 호스팅**("Colorado Legal Resources" — advance.lexis.com) — 이는 주(정부)가 계약을 통해 LexisNexis에게 무상으로 온라인 게재를 요구한 것.
- **대량/전자 데이터**: OLLS가 통합 법전 데이터베이스를 **SGML 텍스트 파일, zip 압축**으로 무상 제공한다는 문구가 검색으로 확인됨: "The statutory database prepared by the General Assembly or its staff containing the official text of the statutes is available only as text files in SGML format and will be provided in a zip file to the requestor without modification." 이는 페이지가 봇 차단(403)으로 직접 원문 열람은 못했으나 검색엔진 캐시 스니펫으로 확인됨 — ⚠️ 정식 열람으로 재검증 필요.
- 매해 타이틀별 다운로드 페이지도 존재(예: "2025 CRS Titles for Download", "2016 Colorado Revised Statutes Titles for Download") — content.leg.colorado.gov 산하.
- 출처: https://leg.colorado.gov/laws/colorado-revised-statutes , https://content.leg.colorado.gov/agencies/office-legislative-legal-services/colorado-revised-statutes-data (403 — 직접 열람 실패, 검색 스니펫 기반), https://leg.colorado.gov/agencies/office-legislative-legal-services/2016-colorado-revised-statutes-titles-download (접근일 2026-07-06)

### 2.2 법적 상태 — 무주석 원문 vs 주석판 (Colorado는 Georgia와 결정적으로 다름)
- Colorado LegiSource 블로그("Who Owns the Law? The Colorado Perspective on Copyright and State Statutes", 2017-04-06)에서 확인된 핵심 내용:
  > Colorado 총회(General Assembly)는 CRS의 편제·표제(headnotes)·조번호 체계까지 포함해 **공공영역(public domain)으로 간주하고 저작권을 주장하지 않는다.**
  > 다만 주법(2-5-118, C.R.S.)상 Committee on Legal Services가 CRS의 **원본 출판물과 부수적 편집물(주석 포함)**에 대해 저작권을 등록할 **권한은 있었으나**, **2016년 3월 4일부로 이 저작권 등록 관행 자체를 중단**했다. 이유는: Georgia 등 다른 주와 달리, Colorado의 주석/편집 작업은 **민간 하청업체(work-for-hire)가 아니라 주 예산으로 고용된 입법 스태프(state-paid legislative staff)가 직접 작성**하고 이미 주 공식 웹사이트에 무상 공개하고 있기 때문.
  > 대조군으로 Georgia 사례를 언급: Georgia는 LexisNexis와 계약해 주석을 작성시키고 그 주석의 저작권을 LexisNexis가 등록 → 주(Georgia)가 보유 → 이게 바로 Georgia v. Public.Resource.Org(2020)에서 다툰 그 "Official Code of Georgia Annotated"임.
- **함의**: Colorado는 Georgia와 반대로, (a) 원문 자체는 원래도 저작권 없음 + (b) 주석조차 이제는 저작권 등록을 안 하는 상태 → **Colorado는 사실상 원문+주석 모두 사실상 자유 이용에 가까운 매우 우호적인 케이스**. 다만 이것이 "영구적 정책 포기"인지 "실무 관행 중단(등록을 안 할 뿐 권리 자체는 유보)"인지는 법적으로 미묘한 차이가 있어 ⚠️ — 상업적 서비스에 활용하기 전 최신 공식 확인(OLLS 문의) 권장.
- 출처: https://legisource.net/2017/04/06/who-owns-the-law-the-colorado-perspective-on-copyright-and-state-statutes/ (403 직접열람 실패, 검색 스니펫 기반), https://coloradofoic.org/colorado-statutes-database-should-be-free-lawmakers-decide/ (접근일 2026-07-06)

### 2.3 이용약관/재배포
- 과거(2016년 이전) 정책: "전체 또는 상당 부분(약 200개 조 이상)을 인쇄물/전자 형태로 재출판·배포하려면 Committee on Legal Services의 사전 허가 필요, 200개 조 미만은 허가 불요."
- 2016.3.4 이후: 저작권 등록 관행 및 통계DB 이용료(fee) 부과 관행 모두 중단. 즉 **사실상 무상+허가 요건도 약화**된 것으로 보이나, 200개조 기준 허가 요건이 공식적으로 폐지됐다고 명시한 1차 문서는 확보하지 못함 ⚠️. → **우리 제품처럼 CRS 전체(전 타이틀)를 미러링하는 것은 "상당 부분 재배포"에 해당할 가능성이 높으므로, 실제 서비스 출시 전 OLLS(Office of Legislative Legal Services)에 정식 서면 확인을 받는 것을 강력 권장**.
- 출처: 검색 스니펫 종합(위 2.1, 2.2 출처와 동일), 접근일 2026-07-06.

### 2.4 규제(Code of Colorado Regulations, CCR)
- 공식 사이트: https://www.sos.state.co.us/CCR/Welcome.do (Colorado Secretary of State)
- 온라인 열람, 규칙(rule) 단위 PDF 생성(`GenerateRulePdf.do`) 가능 확인.
- ⚠️ 전체 CCR 대량 다운로드 방법/조건은 사이트 상에서 확인 못함. 담당 연락처: rules@coloradosos.gov (전화 303-894-2200 ext. 6418) — 필요시 직접 문의 권장.
- 출처: https://www.sos.state.co.us/CCR/Welcome.do , https://www.sos.state.co.us/pubs/CCR/FAQs.html (접근일 2026-07-06)

---

## 3. 제3자 미러(Justia, Cornell LII 등) — 재배포 조건은 원문보다 더 제한적

**핵심 요지**: 원문(statutory text) 자체가 공공영역이어도, 제3자 사이트를 거쳐 받은 사본에는 **그 사이트의 이용약관**이 별도 계약으로 걸림 — P1-1(판례DB)에서 확인된 것과 동일한 구조.

### 3.1 Justia (law.justia.com)
- Justia 이용약관: "reproduce, duplicate, copy, sell, trade, resell or exploit for any commercial purposes" 콘텐츠 사용 금지 — **명시적으로 상업적 재배포 금지**.
- Justia의 주(state) 규정(regulations) 콘텐츠는 Public.Resource.Org가 구축한 프로그램을 통해 Fastcase가 제공("edicts of government"로 저작권 없음이라고 스스로 밝힘)이지만, **그럼에도 자사 사이트 접근 콘텐츠의 상업적 사용/재배포는 이용약관으로 금지**.
- 결론: Justia는 statutes 원문 확보 대체 소스로 **쓸 수 없음** — 굳이 쓰려 해도 이용약관 위반. 정부 1차 소스(statutes.capitol.texas.gov, leg.colorado.gov)를 직접 쓰는 것이 유일하게 깨끗한 경로.
- 출처: https://www.justia.com/terms-of-service/ (접근일 2026-07-06)

### 3.2 Cornell Legal Information Institute (LII, law.cornell.edu)
- LII 자체 고지: "In those cases where the underlying texts are government documents, those texts lie in the public domain. The LII does not assert copyright in US Government works, but we do claim copyright in markup, navigation apparatus, and other value-added features" — 원문 자체엔 저작권 주장 안 하지만 **자기들이 추가한 마크업/네비게이션 구조물에는 저작권 주장**.
- 결정적 문구: "Distribution of these pages on the Internet does not constitute consent to any use of this material for commercial redistribution" — **상업적 재배포는 명시적으로 동의 대상 아님**(= 사실상 금지에 가까움).
- LII는 주로 연방법(USC, CFR) 중심이고 주(state) 법전은 부분적/링크 위주로만 다루는 경우가 많아, Texas/Colorado 대량 확보 소스로서의 실효성 자체도 낮음.
- 출처: https://www.law.cornell.edu/lii/terms/copyright_and_attribution (접근일 2026-07-06)

### 3.3 함의
- **제3자 미러는 "이미 정리되어 편해 보이지만" 상업적 온프레미스 제품에는 오히려 법적으로 더 위험한 경로** — 원문 자체의 퍼블릭도메인 지위와 무관하게, 그 사본을 얻은 경로(웹사이트)의 계약 조건이 추가로 걸리기 때문.
- 우리 제품은 **반드시 정부 1차 소스(TLC의 statutes.capitol.texas.gov, Colorado OLLS의 content.leg.colorado.gov)에서 직접 확보**해야 하며, Justia/Cornell 데이터를 "더 깨끗하게 정리된 사본"이라는 이유로 대신 쓰는 것은 재배포 조건상 오히려 더 나쁜 선택.

---

## 4. 종합 판단 및 P1-1과의 연계

1. **판례(P1-1)보다 법령(A3)이 법적으로 더 깨끗함**: 판례는 정부가 직접 대량 다운로드 경로를 제공하지 않아 CourtListener/CAP 같은 제3자 비영리 미러에 의존해야 했지만, **법령은 Texas·Colorado 둘 다 주정부가 직접 공식 사이트에서 대량 다운로드 경로(zip/HTML/Word/SGML)를 제공한다고 알려져 있음**(⚠️ Texas는 JS 렌더링 SPA라 이번 조사의 자동화 도구로는 실제 다운로드 링크를 직접 못 봄 — 아래 "실패한 접근 시도" 참조, 브라우저 직접 확인 필요) — 제3자 의존 없이 1차 소스에서 바로 미러링 가능할 것으로 보임.
2. **무주석 원문만 쓰면 두 주 모두 저작권 문제 없음** — Georgia 판례의 "annotated는 저작권 가능, unannotated는 공공영역" 구분이 정확히 적용됨. Colorado는 한 발 더 나아가 주석조차 저작권 등록을 포기한 상태라 오히려 더 유리.
3. **제3자 미러(Justia, Cornell LII)는 쓰면 안 됨** — 원문 자체는 공공영역이어도 그 사이트를 통한 사본에는 상업적 재배포 금지 약관이 걸림(위 3장). 반드시 정부 1차 소스에서 직접 받아야 함.
4. **남은 리스크는 "재배포/상업적 이용" 관련 세부 약관의 불확실성**(⚠️ 표시한 항목들) — 판례처럼 "약관에 명시적으로 금지"된 사례는 발견되지 않았으나, 완전한 법적 확정을 위해서는:
   - Texas: TLC(Texas Legislative Council)에 statutes.capitol.texas.gov 데이터의 상업적 재배포 관련 서면 확인 요청
   - Colorado: OLLS(Office of Legislative Legal Services)에 CRS 전체 미러링+상업적 서비스 활용에 대한 서면 확인 요청 (2016년 정책 변경이 상업적 재배포까지 포괄하는지 명확화 필요)
5. **규제(TAC/CCR)는 MVP 필수 아님** — 있으면 좋지만 대량 다운로드 경로가 판례/법령만큼 명확히 문서화되어 있지 않아 우선순위 낮음(사용자 지시대로 "시간 되면" 수준).
6. **정확성/현행성(currentness) 관련 gotcha** — 이것은 재배포 라이선스와 별개의 문제로, 법률리서치 제품에는 오히려 더 치명적일 수 있음:
   - "무주석 원문이 공공영역"이라는 것과 "그 원문이 항상 최신(current)"이라는 것은 별개임. Texas/Colorado 모두 매 입법회기(annual/biennial session)마다 개정되며, 공식 사이트도 개정법 반영에 수 주~수개월의 시차(session law → codified statute 반영)가 있을 수 있음 — 이번 조사에서 그 정확한 랙타임은 확인하지 못함 ⚠️.
   - 조번호(section numbering)·챕터 구조·"공식적" 지위는 TLC(Texas)/OLLS(Colorado) 같은 주정부 기관만 보증 — 제3자 미러(Justia 등)나 우리 자체 미러가 파싱을 잘못하면 "공식판과 다른 조번호/문구"가 로컬 DB에 남을 위험이 있음. 판례에서 지적된 "AI 환각 인용 오류로 변호사가 제재받은 사례"(P1-2 참조)와 유사한 리스크가 법령 오염에도 그대로 적용됨 — **정기적으로 공식 사이트와 자동 대사(diff)하는 무결성 검증 파이프라인이 반드시 필요**.
   - Colorado의 "annotation 저작권 등록 중단(2016)"이 향후 뒤집힐 수 있는 "관행 중단"인지 "영구 정책"인지 법적으로 불명확 — 장기적으로 재확인 필요.

## 5. 액션 아이템
| 항목 | 담당/연락처 | 확인 사항 | 우선순위 |
|---|---|---|---|
| Texas TLC 서면 확인 | Texas Legislative Council (tlc.texas.gov 문의창구) | statutes.capitol.texas.gov 대량 다운로드 데이터의 상업적 서비스(로컬 미러+유료 SaaS) 활용 가능 여부 | 🟠 P1 |
| Colorado OLLS 서면 확인 | Office of Legislative Legal Services (content.leg.colorado.gov 문의) | 2016년 이후 정책 하에서 CRS 전체 미러링 + 상업적 서비스 활용 가능 여부, "200개 조" 기준 여전히 유효한지 | 🟠 P1 |
| Texas Download.aspx 브라우저 직접 확인 | 개발자 직접 브라우저 접속 필요(JS SPA라 curl/WebFetch로 콘텐츠 확인 불가) | 실제 대량 다운로드 링크/포맷(zip 등) 존재 여부 확인 | 🟠 P1 |
| Colorado 403 페이지 재열람 | 직접 브라우저 접속 필요(WebFetch 봇 차단됨) | content.leg.colorado.gov, legisource.net 원문 직접 확인 | 🟡 P2 |
| TAC/CCR 대량 다운로드 방법 확인 | TX: sos.state.tx.us 문의 / CO: rules@coloradosos.gov | 전체 규제 데이터 일괄 확보 경로 | 🟢 P3 (필수 아님) |
| 개정 랙타임(session law → codified) 정량 확인 | TLC / OLLS 문의 또는 과거 개정 사례 직접 비교 | 공식 사이트가 최신 개정법을 반영하는 데 걸리는 실제 시차 | 🟠 P1 (정확성이 안전 최우선 요소이므로) |

---

## 실패한 접근 시도 로그 (403 / 렌더링 실패)

| 날짜 | URL | 결과 | 비고 |
|---|---|---|---|
| 2026-07-06 | https://content.leg.colorado.gov/agencies/office-legislative-legal-services/colorado-revised-statutes-data | HTTP 403 Forbidden (WebFetch) | 봇 차단으로 추정. 검색엔진 캐시 스니펫으로만 SGML/zip 배포 문구 확인, 원문 미확인 |
| 2026-07-06 | https://legisource.net/2017/04/06/who-owns-the-law-the-colorado-perspective-on-copyright-and-state-statutes/ | HTTP 403 (WebFetch, 최초 조사 시) | 검색 스니펫 기반 재구성 |
| 2026-07-06 | https://statutes.capitol.texas.gov/Download.aspx | WebFetch: "다운로드 옵션 없음"으로 응답 / curl: Angular SPA 셸만 반환, 실제 콘텐츠 미확인 | JS 클라이언트사이드 렌더링 페이지라 정적 페치 도구로는 실제 다운로드 UI를 볼 수 없음. 브라우저 직접 접속 필요 |

---

*이 조사는 web search + web fetch(공개 페이지)로 수행. 일부 페이지(content.leg.colorado.gov, legisource.net, statutes.capitol.texas.gov/Download.aspx)는 봇 차단(403) 또는 JS 렌더링 문제로 직접 열람 실패 — 검색엔진 스니펫 기반 재구성이거나 ⚠️ 미확정 표시함. 해당 항목은 원문 재확인 및 법률 자문 권장.*

**작성**: AI 조사 에이전트
**마지막 업데이트**: 2026-07-06
