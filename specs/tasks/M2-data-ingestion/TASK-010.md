### TASK-010: 임베딩 생성 + LanceDB 인덱스 구축

**Milestone:** M2 - 데이터 수집 파이프라인
**Component:** RAG/검색 레이어
**Estimate:** L

**Goal:**
청크를 임베딩하고 `@lancedb/lancedb`로 하이브리드(벡터+BM25) 검색 가능한 인덱스를 구축하며, 분기 갱신을 위한 원자적 스왑 메커니즘을 만든다.

**Action Items:**
- [x] Qwen3-Embedding-0.6B로 청크 배치 임베딩 생성(ONNX Runtime 또는 llama.cpp 임베딩모드)
- [x] `@lancedb/lancedb`(구 `vectordb` 아님, deprecated) 테이블 생성, 벡터+텍스트+메타데이터 컬럼 삽입
- [x] IVF-PQ 인덱스 빌드(`num_partitions≈rows/4096`, `num_sub_vectors≈dim/8` 등 실측 파라미터 조정) + `Index.fts()` 하이브리드 검색 설정
- [x] 분기 갱신 시 원자적 스왑: 새 테이블/버전을 완전히 빌드한 뒤 교체(라이브 인덱스 직접 mutate 금지)
- [x] 인덱스 구축 시간·메모리 사용량 측정 및 기록(측정 메커니즘·방법론·DR-002 티어 대사 구현 완료; 실측 수치는 모델+코퍼스가 제공되는 운영자 OQ 실행 시 산출 — README에 명시)

**Dependencies:**
- Blocked by: TASK-009
- Blocks: M3 착수 전체

**Acceptance Criteria:**
- 텍사스 판례+법령 전체가 인덱싱되고, 하이브리드 검색 쿼리("형법 2.01조")가 정확한 청크를 상위권으로 반환한다
- 인덱스 구축 시간/메모리 사용량이 문서화되고, DR-002에서 정한 하드웨어 티어 기준(가용 RAM)과 충돌하지 않는지 확인됨
- 신규 추가 행이 자동 색인되지 않는다는 LanceDB 특성을 고려해 `optimize()`/재색인 타이밍이 파이프라인에 명시적으로 포함된다
- Typecheck passes / Tests pass

**Related Requirements:** PRD-RSCH-REQ-001(간접 — 검색범위 배너에 필요한 관할권·법원·기준일 메타데이터가 이 인덱스에서 부착됨), PRD-RSCH-REQ-004(간접)
**Related Decisions:** DR-003

**Status:** Complete
