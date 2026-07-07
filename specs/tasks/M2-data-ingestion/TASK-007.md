### TASK-007: 판례 벌크 다운로드+파싱(CourtListener)

**Milestone:** M2 - 데이터 수집 파이프라인
**Component:** 데이터 수집 파이프라인
**Estimate:** M

**Goal:**
CourtListener 벌크데이터에서 텍사스 3개 법원의 판례를 다운로드·필터링·파싱해 공통 문서 포맷으로 변환한다.

**Action Items:**
- [x] CourtListener 벌크데이터(Courts, Dockets, Opinion Clusters, Opinions CSV) 다운로드 스크립트 작성(S3 정적 파일, 계정/API키 불요)
- [x] Opinions CSV의 컬럼 스키마 확인(원문 텍스트/HTML마크업이 어느 컬럼인지 — `models.py` 참조 또는 API `OPTIONS` 요청으로 확인, 기존 리서치 갭 해소)
- [x] `tex`/`texcrimapp`/`texapp` 법원 코드로 클라이언트단 필터링
- [x] 공통 중간 문서 포맷(id, court, date, full_text, citation, source_provenance 등)으로 변환
- [x] 분기 갱신 재실행 시 이전 다운로드와 구분되는 버전 태깅

**Dependencies:**
- Blocked by: TASK-001
- Blocks: TASK-009

**Acceptance Criteria:**
- 텍사스 3개 법원의 판례가 다운로드되고 건수가 실측 기준치(대법원 32,562+/형사항소 73,259+/항소법원 494,400+)와 합리적 범위에서 일치한다
- 임의 표본 10건의 원문 텍스트가 실제 판례 내용임을 육안 확인
- 변환된 문서 포맷에 소스/라이선스/조회시각 메타데이터가 포함된다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-RSCH-REQ-004(간접 — 데이터 정확성이 "인용 환각 없음" 요구사항의 전제조건)
**Related Decisions:** DR-006

**Status:** In Progress
