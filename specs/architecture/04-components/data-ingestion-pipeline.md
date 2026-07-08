### 4.6 데이터 수집 파이프라인
**Responsibility:** 텍사스 판례·법령 코퍼스를 합법적으로 확보하고 주기적으로 갱신.
**Technology:**
- 판례: CourtListener 벌크데이터(Free Law Project) — Public Domain Mark, 계정/API키 불요, 분기별(3/6/9/12월 말) 정적 CSV 스냅샷. 텍사스 3개 법원 코드(`tex`/`texcrimapp`/`texapp`)로 클라이언트단 필터링.
- 법령: TLC(`statutes.capitol.texas.gov`) — `assets/StatuteCodeDownloads.json` 매니페스트에 31개 법전 전체의 다운로드 경로가 구조화되어 있고, 실제 파일은 `tcss.legis.texas.gov/resources/Zips/{2글자코드}.htm.zip` 정적 URL로 브라우저 자동화 없이 순수 HTTP GET만으로 확보 가능(2026-07-07 Playwright 실사로 확정).
- 무결성: 공식 소스 대비 주기적 표본 대사(row-count sanity check, spot-diff) — "로컬 미러 파싱 오류"는 "AI 환각 인용"과 동일한 실패모드로 취급.

**Interfaces:** 온보딩 흐름(DR-008)에서 최초 다운로드, 이후 수동/자동 분기 갱신 트리거.
**Key Design Notes:** 콜로라도는 판례 커버리지 실측 미달(항소법원 기준 공식 대비 2~4%)로 v1 전면 제외(법령까지 포함) — 단일주 스토리로 단순화. 하버드 CAP 백필은 CourtListener에 이미 흡수됐다는 근거로 v1 제외.
**Related Requirements:** PRD-RSCH-REQ-001~005, OQ-001(해소).
