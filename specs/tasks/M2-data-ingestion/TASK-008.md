### TASK-008: 법령 다운로드+파싱(TLC)

**Milestone:** M2 - 데이터 수집 파이프라인
**Component:** 데이터 수집 파이프라인
**Estimate:** M

**Goal:**
텍사스 입법위원회(TLC) 공식 소스에서 31개 법전 전체를 다운로드·파싱해 공통 문서 포맷으로 변환한다.

**Action Items:**
- [x] `statutes.capitol.texas.gov/assets/StatuteCodeDownloads.json` 매니페스트 fetch
- [x] 31개 법전 각각의 `tcss.legis.texas.gov/resources/Zips/{약어}.htm.zip` 순회 다운로드(순수 HTTP GET, 브라우저 불요)
- [x] HTML 구조 파싱: 조번호(`<a name="N.NN">`)·조문·개정이력 문단 경계 추출(실제 다운로드 샘플에서 확인된 구조 기준)
- [x] 무주석 원문만 사용 확인(Vernon's 주석판 혼입 방지 — `I1`(Insurance Code Not Codified) 등 코드 목록과 대조)
- [x] 공통 중간 문서 포맷으로 변환(조번호, 조문, 챕터/타이틀 구조, 시행일 등)

**Dependencies:**
- Blocked by: TASK-001
- Blocks: TASK-009

**Acceptance Criteria:**
- 31개 법전 전체가 다운로드되고, 각 법전 최소 1개 조문이 파싱되어 원문과 일치함을 육안 확인
- Penal Code 2.01조("PROOF BEYOND A REASONABLE DOUBT")가 정확히 파싱됨(회귀 테스트 케이스로 고정)
- 변환된 문서 포맷에 소스/조회시각 메타데이터가 포함된다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-RSCH-REQ-004(간접 — 데이터 정확성이 "인용 환각 없음" 요구사항의 전제조건)
**Related Decisions:** DR-006

**Status:** Complete

**Validation:** All 9 groundwork dimensions approve (code-quality 92, test-quality 93, security 96, spec-alignment 96, code-simplifier 92, housekeeping 92, performance 96; architecture & design-consistency N/A — no architecture doc / design system in scope). Output unified onto the shared `src/shared/ingestion/document.ts` `IngestedDocument` contract (TASK-007). Follow-ups tracked in `specs/unworked_review_issues/2026-07-08_005809_task-008.md`: live-verify the appendix/legacy-section canonical URL scheme against statutes.capitol.texas.gov, and move statute ingest off the main thread (utilityProcess) if it ever runs alongside interactive UI.
