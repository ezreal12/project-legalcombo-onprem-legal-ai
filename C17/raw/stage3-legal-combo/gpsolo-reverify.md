# ABA GPSolo 회원/구독자 수 재조사 (규칙4 §4-2-9 결함 대응)

조사일: 2026-07-04
조사자: 법무결합 후보(#9) Stage3 §4 유통 항목 근거 재확인
배경: candidates.md §4에 인용된 "ABA GPSolo 20,000+ 구독자"가 raw/stage3-legal-combo/findings.md 어디에도 근거가 없음이 규칙4 검증 라운드2에서 발견됨(§4-2-9 위반). 아래는 WebSearch/WebFetch만으로(browsermcp/Playwright 금지 지시) 처음부터 재조사한 기록.

## 접근 시도 및 결과

### 1차 출처 직접 접근 — 실패
- [x] https://www.americanbar.org/groups/gpsolo/about/membership/ — GPSolo 공식 회원수 확인 목적 — **WebFetch HTTP 403 Forbidden** — 2026-07-04
- [x] https://www.americanbar.org/groups/gpsolo/ — 동일 목적 — **WebFetch HTTP 403 Forbidden** — 2026-07-04
- 규칙1에 따라 위 2건은 접근 실패로 기록. (규칙2 browsermcp/Playwright 재조사는 이번 작업 지시상 금지되어 수행하지 않음 — 오케스트레이터 지시 "WebSearch/WebFetch만 사용" 준수.)

### WebSearch 스니펫 기반 확인 (1차 출처의 검색엔진 캐시/요약)
- WebSearch "ABA GPSolo Division members number..." → 스니펫: "With more than 21,000 members, the ABA Solo, Small Firm and General Practice Division is committed to providing unique resources exclusively for solo, small firm and general practitioners, who represent half of the nation's lawyers." (출처로 제시된 링크: americanbar.org/groups/gpsolo/, 날짜 미상)
- WebSearch ""GPSolo" ABA division "members" site:americanbar.org" → 동일 문구 "more than 21,000 members" 재확인.
- WebSearch ""GPSolo Division" "21,000 members" ABA"" → "member numbers varying slightly depending on the publication date (ranging from over 10,000 to more than 21,000 members)" — 즉 ABA 자체 페이지들 간에도 스냅샷 시점에 따라 수치가 다름을 시사(날짜 미상 문제).

### 미디어킷/스폰서십 페이지 (ABA 공식 미디어파트너, WebFetch 성공)
- [x] https://abamedia-events.com/solo-small-firm-and-general-practice-division — WebFetch 성공 — "Reach: 30,000+ members" (2026 GPSolo Fall Meeting 언급 있음 → 2026년 시점 자료로 추정, 정확 발행일 미상) — 2026-07-04
- [x] https://abamedia-events.com/aba-gp-solo-product-enews — WebFetch 성공 — "over 20,000 engaged members"가 GPSolo 월간 이메일(Product eNews) 도달수로 명시. 발송주기 "Monthly - Third Wednesday of the Month", 평균 오픈율 40%. 발행일 미상. — 2026-07-04
- WebSearch "ABA GPSolo media kit 2026..." 스니펫: "GPSolo Magazine reaches 20,000 members... Monthly email sponsorships reach over 20,000 engaged members, and as the Presenting Sponsor of the GPSolo Roundup, sponsors reach over 20,000 subscribers." — 즉 원 candidates.md의 "20,000+ 구독자" 문구는 GPSolo Roundup(뉴스레터) 스폰서십 도달수 표현과 거의 정확히 일치.
- [ ] https://abamedia-events.com/gp-solo-division-sponsorship-packages — WebFetch 성공했으나 회원수/구독자수 관련 구체 수치 없음(페이지에 통계 미포함) — 2026-07-04

## 종합 판단

1. **"20,000+ 구독자"라는 표현 자체는 실제로 존재하는 근거와 합리적으로 일치한다.** ABA의 공식 미디어·스폰서십 파트너(abamedia-events.com, ABA Media & Event Opportunities)가 GPSolo 월간 뉴스레터(Product eNews)/GPSolo Roundup의 스폰서 도달수를 "20,000+ engaged members" / "20,000+ subscribers"로 명시하고 있음(WebFetch로 직접 확인, 위 항목).
2. **다만 이 수치는 "마케팅/스폰서십 자료" 출처이지 ABA 공식 회원통계 페이지(americanbar.org)의 1차 확인은 아니다** — 해당 1차 출처는 이번 조사에서 WebFetch 403으로 접근 실패(위 체크리스트). WebSearch 스니펫으로 간접 확인한 디비전 전체 회원수는 21,000~30,000+로 페이지마다 상이(발행일 미상, 시점 차이로 추정).
3. **결론: 원 candidates.md 서술("20,000+ 구독자, 마케팅자료 기준, 공식회원수 비공개")은 방향성 자체는 재조사로 뒷받침되나, 최초 작성 시 raw/findings.md에 근거를 남기지 않은 것은 §4-2-9(출처추적성) 위반이 맞다.** 이번 재조사로 실제 출처(abamedia-events.com 미디어킷 2건)와 접근일자를 확보해 이 파일에 기록함으로써 결함을 해소한다.
4. 디비전 전체 회원수(21k~30k, 미디어킷과 페이지마다 상이)와 "20,000+ 구독자/engaged members"(뉴스레터 스폰서십 도달수)는 서로 다른 지표이므로 혼동하지 않도록 candidates.md 서술에 구분해 반영한다.

## 규칙1 체크리스트 (미확인/실패 항목)
- [ ] https://www.americanbar.org/groups/gpsolo/about/membership/ — GPSolo 공식 1차 회원수 확인 — WebFetch 403 Forbidden — 2026-07-04
- [ ] https://www.americanbar.org/groups/gpsolo/ — 동일 목적 — WebFetch 403 Forbidden — 2026-07-04
- 참고: 이번 작업 지시가 "WebSearch/WebFetch만 사용(browsermcp/Playwright 금지)"이라 규칙2의 browsermcp 재조사는 수행하지 않음 — 향후 정식 재조사 필요 시 사용자 승인 하에 Playwright/browsermcp로 위 2개 URL을 재시도할 것.
