# A1: CourtListener / Harvard CAP 벌크 다운로드 엔지니어링 조사

**조사일**: 2026-07-06
**우선순위**: P1 (선행 조사 `2026-07-05_P1-1_caselaw-db-license.md`의 액션 아이템 후속)
**상태**: 🟢 다운로드 메커니즘 자체는 확인 완료 / 🟡 Texas·Colorado 정량 커버리지 검증은 여전히 갭

**조사 방법**: WebSearch + WebFetch로 공식 페이지 원문 직접 확인 (브라우저 자동화 도구 없음 — WebFetch가 반환한 텍스트는 대상 페이지를 축약 모델이 요약한 것이므로, 페이지가 JS 렌더링 의존적이거나 콘텐츠가 짧을 경우 일부 항목이 "찾을 수 없음"으로 나옴. 아래 각 항목에 신뢰도를 표시함).

---

## 1. CourtListener Bulk Data (Free Law Project)

### 1.1 정확한 URL
- **공식 안내 페이지**: `https://www.courtlistener.com/help/api/bulk-data/` → 301 리다이렉트 → `https://wiki.free.law/c/courtlistener/help/api/bulk-data/bulk-legal-data` (실제 콘텐츠는 여기)
- **허브 페이지**(Bulk Data vs REST API 링크 모음): `https://wiki.free.law/c/courtlistener/help/api/bulk-data`
- **실제 파일 저장소(S3 브라우징 인터페이스)**:
  `https://com-courtlistener-storage.s3-us-west-2.amazonaws.com/list.html?prefix=bulk-data/`
- **케이스로 임베딩(별도 데이터셋, 2TB)**: `s3://com-courtlistener-storage/embeddings/opinions/` (인벤토리: `s3://com-courtlistener-storage/embeddings/inventories/`)
- **확인**: courtlistener.com/help/api/bulk-data/, wiki.free.law/c/courtlistener/help/api/bulk-data/bulk-legal-data (2026-07-06 접근)

### 1.2 파일 포맷 & 카테고리
전부 **CSV** (UTF-8, 헤더 포함). 확인된 카테고리:
- **Courts** — 법원 메타데이터 (최초 임포트 권장 테이블)
- **Dockets** — 사건번호·사건명 등 고레벨 사건 정보, 수백만 행
- **Opinion Clusters & Opinions** — 판례 본문 + 메타데이터. **가장 큰 벌크 파일** (⚠️ 우리 제품의 핵심 원천 데이터가 여기)
- **Citations Map** — 인용 관계
- **Parentheticals** — 법원이 작성한 짧은 의견 요약
- **Financial Disclosures** — 32,336개 문서, 1,901,720개 투자 기록 (판사 재산공개, 우리 제품과 무관)
- **Judges** — 판사 데이터베이스
- **Oral Arguments** — "세계 최대 규모"라고 자체 서술 (음성/구두변론, 텍스트 판례와 별개)

⚠️ **가정/미확인**: opinions CSV에 "판례 원문 전체 텍스트"가 컬럼으로 그대로 들어있는지, 아니면 별도 XML/HTML 필드로 나뉘어 있는지, 컬럼 스키마 상세(필드명)는 이번 조사에서 원문 확인 못 함 — wiki 페이지는 "필드 정의는 코드베이스(models.py) 참조 또는 API에 HTTP OPTIONS 요청"이라고 안내. 실제 엔지니어링 착수 전 스키마를 models.py나 OPTIONS 응답으로 별도 확인 필요.

### 1.3 라이선스 (원문 인용)
> "당사의 벌크 데이터 파일은 알려진 저작권 제한이 없습니다." (원문: "free of known copyright restrictions") — [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/) 적용
- **출처**: https://wiki.free.law/c/courtlistener/help/api/bulk-data/bulk-legal-data (접근일 2026-07-06)
- 이전 조사(P1-1)의 인용과 문구·라이선스 종류 동일 — **변경 없음, 재확인됨**.

### 1.4 갱신 주기
> "분기별로... 3월, 6월, 9월, 12월의 마지막 날 태평양 표준시 오전 3시부터 재생성" (생성에 수 시간 소요)
- 출처: 상동, 2026-07-06 접근.
- ⚠️ 실무 함의: 우리 제품의 "정기 오프라인 업데이트" 주기는 최소 분기 단위로 설계해야 함 (매일/매주 갱신 불가능).

### 1.5 규모 / 텍사스·콜로라도 관련
- 확인된 유일한 규모 수치는 **임베딩 데이터셋 약 2TB** (opinions 벌크 CSV 자체의 GB 수치는 페이지에 명시 안 됨, ⚠️ 미확인).
- **Texas/Colorado 주별 데이터 규모(건수·GB)는 이 페이지에 전혀 언급 없음** — courtlistener.com/help/coverage/opinions/ 페이지도 확인했으나 두 주에 대해 법원 목록(대법원/항소법원/지방법원 명칭)만 나열될 뿐, 커버리지 시작연도·소스·완전성 수치는 없음.
- ⚠️ **P1-1에서 이미 지적된 갭이 이번 조사로도 해소되지 않음**: "Texas/Colorado의 CourtListener 판례 건수를 실제로 API/벌크파일에서 집계해 그 주 공식 리포터 수록 건수와 대사"하는 정량 검증은 여전히 별도 작업으로 남아있음 (이번 조사는 다운로드 메커니즘 확인에 한정).

### 1.6 전체 규모(자체 주장치)
- CourtListener 자체 서술: "9백만~1천만 건 이상의 판례" (federal + state + specialty courts), PACER 문서 약 1,720만 건.
- 출처: WebSearch 결과 요약 (courtlistener.com FAQ / 홈페이지, 2026-07-06). ⚠️ 원문 페이지를 직접 fetch해 정확한 문장으로 인용하지는 못함 — 검색엔진 요약 기반이므로 신뢰도는 P1.1보다 낮음. 엔지니어링 착수 전 `courtlistener.com/faq/` 원문 재확인 권장.

---

## 2. CourtListener REST API v4 — 상업적 재배포 제한 재검증

### 2.1 핵심 발견: 제한은 "Membership 기반 API"에만 적용, Bulk Data에는 적용 안 됨 (원문 근거)

> "Membership-based API access may not be used to power a revenue-positive commercial product, service, or feature"

> "Membership-based API access may not be used to build tools for for-profit or non-profit organizations, even if those tools aren't sold outside the company. We consider internal tooling that supports an organization's operation to be commercial use"

- **출처**: https://free.law/membership/allowed-api-usage/ (접근일 2026-07-06)
- 이 문구는 P1-1에서 인용한 "may not be used to power a revenue-positive commercial product..." 와 **완전히 동일** — 정책 변경 없음, 여전히 유효.
- **중요**: 이 페이지는 명시적으로 "Membership-based **API** access"라고 한정하고 있고, Bulk Data와 REST API를 별도 섹션(`/wiki/c/courtlistener/help/api/bulk-data`, `/wiki/c/courtlistener/help/api/rest`)으로 나눠 놓았을 뿐, **Bulk Data 자체에 대한 상업적 사용 제한 문구는 이 페이지에도, bulk-legal-data 페이지에도 존재하지 않음** (Public Domain Mark만 적용).
- ⚠️ **판단(추정 포함)**: "벌크 데이터 파일을 다운로드해서 자사 제품의 내부 검색 인덱스로만 쓰는 것"은 (a) API 호출을 전혀 쓰지 않고 (b) Public Domain Mark로 배포된 CSV 파일을 그대로 가져다 쓰는 것이므로, 이 제한 조항의 문언상 적용 대상이 아니라고 볼 근거가 있음. 다만 이 판단은 "Membership-based API access"라는 문구가 Bulk Data 다운로드 자체(예: 다운로드 시 회원가입/약관 동의가 필요한지)까지 포괄하는지에 대한 명시적 반증 문장은 못 찾았으므로 **⚠️ 가정**이다 — 실제 다운로드 시 나타나는 클릭랩 약관(EULA)이 별도로 있는지 확인이 필요.
- 참고로 2026-05-07 Free Law Project 공지(`free.law/2026/05/07/api-included-in-memberships/`)에 따르면 API 접근 정책이 최근 완화됨: 이전에는 승인 대기가 필요했으나 "이제 모든 CourtListener 멤버가 모든 API에 직접 연결 가능"으로 바뀌고, 신규 사용자 기본 요청 한도는 낮아졌지만(시간당 5,000 → 더 낮은 기본값) 1,000회 이상 요청한 기존 사용자는 기존 요금 유지. **상업적 재배포 금지 조항 자체는 이 공지에서 변경되지 않음** — 접근 편의성만 개선.

### 2.2 결론 (P1-1 대비 갱신)
P1-1의 "벌크 파일=자유 재배포 가능, 유료 API 멤버십=상업적 사용 금지"라는 이분법은 **2026-07-06 기준으로도 여전히 정확**하다. 우리 제품이 "CourtListener 벌크 데이터를 정기 다운로드하여 로컬 인덱스를 구축하고, 런타임에는 CourtListener API를 호출하지 않는" 아키텍처를 취한다면 이 상업적 사용 제한에 걸리지 않을 가능성이 높다 (⚠️ 최종 확정은 아니며, 자체 판단이므로 상업화 직전 Free Law Project에 서면 확인 권장 — 특히 "내부 도구도 commercial use로 간주"라는 문구가 폭넓게 해석될 여지가 있어 리스크 완전 제로는 아님).

---

## 3. Harvard Caselaw Access Project (CAP / case.law)

### 3.1 현재 상태: 2024년 3월 아카이브 전환, 벌크 다운로드 자체는 유지
- **전환 발표**: Library Innovation Lab 블로그, 2024-03-26
  > "We will continue hosting the CAP data in bulk for researchers, and as individual readable cases, at case.law."
  — 출처: https://lil.law.harvard.edu/blog/2024/03/26/transitions-for-the-caselaw-access-project/ (접근일 2026-07-06)
- 동시에 case.law의 **검색 기능과 API는 중단**("services that can be better provided elsewhere") — 2024년 9월부터 구버전은 `old.case.law`로만 유지, 네이티브 검색은 2024-09에 완전 비활성화되고 CourtListener의 Advanced Case Law Search로 안내.
- Free Law Project 발표(2024-03-26, `free.law/2024/03/26/all-the-case-law/`): CAP의 "거의 900만 건(nearly nine million decisions)"을 CourtListener 판례 컬렉션에 전량 통합("added their entire collection...to our case law collection"), 총 CourtListener 컬렉션은 "거의 1천만 건(nearly ten million decisions)"으로 서술.
- ⚠️ **실무 함의**: case.law는 "죽은 서비스"가 아니라 "벌크 다운로드 전용 아카이브 + CourtListener가 사실상 후속 인터페이스" 상태. 검색 UI/API를 기대하고 case.law에 접근하면 안 되고, 대량 다운로드는 case.law(또는 아래 미러들)에서, 검색/최신 갱신은 CourtListener에서 가져오는 이원화 구조로 이해해야 함.

### 3.2 실제 다운로드 방법 / 미러
- **Hugging Face**: `https://huggingface.co/datasets/free-law/Caselaw_Access_Project`
  - 포맷: **Parquet** (Datasets/Dask 라이브러리로 접근)
  - 전체 크기: **38.1 GB**
  - 규모: 600만 건 이상의 미국 주/연방 판결문, 360년 커버
  - 라이선스: **CC0-1.0** ("공개 도메인으로 제공, 저작권 제한 없이 자유롭게 사용 가능")
  - 출처: huggingface.co/datasets/free-law/Caselaw_Access_Project (접근일 2026-07-06)
- **Kaggle**: `kaggle.com/harvardlil` (주별 개별 데이터셋도 있음, 예: `kaggle.com/datasets/harvardlil/caselaw-dataset-illinois` — Texas/Colorado 개별 데이터셋 존재 여부는 이번 조사에서 직접 확인 못 함, ⚠️ 미확인, 별도 검색 필요)
- **case.law 자체 다운로드 페이지**(`case.law/download/`)는 **404 반환** — 구조가 바뀌었거나 페이지가 사라짐 (⚠️ 확인 필요, 현재는 Hugging Face/Kaggle이 사실상 1차 배포 채널로 보임)
- case.law 메인/About 페이지(`case.law/`, `case.law/about/`)는 WebFetch로 반복 접근했으나 **JS 렌더링 의존형 페이지로 추정되어 본문 텍스트를 거의 가져오지 못함** (제목만 반환) — ⚠️ 미확인 항목: case.law 자체 페이지에 명시된 최신 CC0 문구·다운로드 절차는 직접 인용하지 못했고, Hugging Face 데이터셋 카드의 CC0 표기로 간접 확인함.

### 3.3 커버리지
- 1658년~2020년 (기존 P1-1 조사의 "~2018"보다 최근 자료에서는 "가장 최근 사건은 2020년"으로 서술 — WebSearch 요약 기준, ⚠️ 원문 재확인 안 됨, P1-1과 소폭 불일치하므로 정확한 컷오프 연도는 추가 확인 필요).
- 6.4~6.7백만 건, "거의 모든 주(state)의 선례적 법(precedential law)" 커버를 자체 주장하나 주별 세부 통계는 이번 조사에서도 확인 못 함.

---

## 4. 종합 결론 및 남은 갭

### 확인된 것 (신뢰도 높음, 원문 인용 기반)
1. CourtListener 벌크 데이터는 **Public Domain Mark**로 CSV 포맷, S3(`com-courtlistener-storage`)에서 다운로드 가능, **분기별(3/6/9/12월 말)** 갱신.
2. Harvard CAP은 **CC0**, Hugging Face에서 Parquet 포맷·38.1GB로 다운로드 가능, case.law는 검색/API는 중단됐지만 벌크 호스팅은 유지한다고 공식 발표됨.
3. CourtListener의 "상업적 재배포 금지" 조항은 **membership 기반 API 사용에만 적용**되고, bulk data 자체에는 그 제한 문구가 없음 — P1-1의 결론이 재확인됨.

### 남은 갭 (⚠️ 다음 조사 필요)
1. **Texas/Colorado 정량 커버리지 대사**는 여전히 미완료 (P1-1부터 이어지는 핵심 액션 아이템) — 이번 조사는 "어떻게 다운받는지"만 확인했고 "받아보니 그 주에 몇 건이 있는지"는 확인 안 됨. 다음 단계로 실제 벌크 CSV(courts + opinion-clusters + opinions, TX/CO 필터)를 다운로드해 건수를 세고, 텍사스/콜로라도 공식 리포터(예: Texas Supreme Court Reports, Colorado Reports/P.3d)의 수록 건수와 대조하는 작업이 필요함.
2. Opinions CSV의 정확한 컬럼 스키마(원문 텍스트 필드명, 인용 포맷) 미확인 — models.py 또는 API `OPTIONS` 응답으로 확인 필요.
3. case.law 자체 페이지의 최신 이용약관 원문(다운로드시 클릭랩 EULA 존재 여부)을 직접 확인 못함 — JS 렌더링 이슈로 WebFetch가 본문을 가져오지 못했음. 필요시 브라우저 자동화 도구(Playwright 등)로 재시도 권장.
4. CAP 데이터의 정확한 커버리지 종료 연도(2018 vs 2020) 불일치 — 원문 재확인 필요.
5. "내부 도구도 commercial use로 간주"라는 CourtListener 문구가 향후 벌크 데이터에도 유추 적용될 리스크가 완전히 배제되지 않으므로, 상업화 확정 전 Free Law Project에 서면으로 "벌크 데이터 기반 온프레미스 상업 제품"에 대한 명시적 확인을 받는 것을 권장 (P1-1의 액션아이템과 동일선상).

---

*이 조사는 WebSearch + WebFetch(페이지 원문 요약)로 수행되었으며, 일부 페이지(case.law 메인 페이지 등)는 JS 렌더링 의존으로 본문을 완전히 가져오지 못해 검색엔진 요약에 의존한 부분이 있습니다(해당 항목에 ⚠️ 표시). 법적 확정 및 상업화 판단 전 변호사 자문과 Free Law Project 서면 확인이 필요합니다.*

**작성**: AI 조사 에이전트
**마지막 업데이트**: 2026-07-06
