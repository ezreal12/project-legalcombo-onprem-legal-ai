# ARCH: 로컬 벡터DB/RAG 스택 리서치

**조사일**: 2026-07-06
**목적**: `/groundwork:design-architecture` 3번 결정영역("로컬 벡터DB/임베딩 스택") 근거자료
**신뢰도**: Medium (핵심 결정 변수 1개 미확인 — 아래 참조)

---

## 결론 요약

두 코퍼스(판례+법령 vs 매터문서)의 요구사항이 근본적으로 달라 **분리 인덱스**가 정답:

- **텍사스 판례/법령(대량, 분기별 벌크갱신)** → **LanceDB**(Apache-2.0, 온디스크 IVF-PQ ANN, 네이티브 BM25 하이브리드, 버전관리로 원자적 스왑)
- **매터별 사용자 문서(소량, 지속쓰기, 격리 최우선)** → **sqlite-vec + FTS5, 매터당 별도 DB 파일 1개씩** — 격리는 필터링이 아니라 **물리적 분리**로

**탈락**: Qdrant local mode(2만 포인트 제한, dev/test 전용 명시), DuckDB VSS(HNSW 영속성 아직 실험적, 손상위험 문서화됨), Milvus Lite(Linux/macOS만, Windows 미지원 — 이 프로젝트엔 치명적). Chroma는 사용 가능하나 저장백엔드/API가 여러 번 breaking change(duckdb→sqlite, 0.4, 1.0 Rust 재작성) — 장기 솔로 유지보수 관점에서 리스크로 고려.

**결정을 좌우하는 미확인 변수**: 텍사스 판례의 실제 청크 수. 이게 낮은 백만 단위인지에 따라 브루트포스(sqlite-vec)로 충분한지 ANN(LanceDB)이 필수인지 갈림 — **실측 필요**.

---

## 임베딩 모델
- **Qwen3-Embedding-0.6B**(Apache-2.0): 서브-1GB 오픈모델 중 최고 성능(~64.3 MTEB), 긴 컨텍스트, 다국어, GGUF/ONNX 제공. 기본 권장.
- **BGE-M3**(Apache-2.0): dense+sparse(lexical) 네이티브 동시생성, 8192토큰, 법률 파인튜닝 베이스로 좋음. Qwen3-0.6B보다 무거움(~568M).
- **Nomic-embed-text-v1.5**(Apache-2.0): 가장 가벼움(137M, ~274MB), Ollama에서 가장 많이 다운로드됨.
- **EmbeddingGemma-300M**: 온디바이스 성능은 최상급이나 **비OSI "Gemma Terms of Use"** 라이선스(다운스트림 제약 포함) — 상용 법률제품 출시 전 법무검토 필요, 리스크로 플래그.
- **voyage-law-2**(법률특화 최강 성능): **API 전용이라 오프라인 요구와 정면충돌**, 사용 불가.
- 구형 LEGAL-BERT/CaseLawBERT는 검색 인코더로는 약함 — 사용 비권장.
- **ONNX Runtime**으로 오프라인 구동(PyTorch 불필요, 크로스플랫폼).
- **bge-reranker-v2-m3**(CPU 가능, ~130ms/16쌍 배치) 크로스인코더 리랭커 추가 — 법률RAG에서 ROI가 가장 높은 품질 레버 중 하나.

## 청킹 전략
- 고정크기 대신 **구조인식 청킹**: 법령은 조/항/호 경계로, 판례는 논리단위(holding/reasoning)로 분할, 문장은 통째로 유지.
- 메타데이터 필수: 관할권·법원·인용정보·조번호·시행일.
- **Contextual Retrieval**(청크 임베딩 전 짧은 문서/섹션 컨텍스트를 prepend) — Anthropic 보고 기준 검색실패 약 49% 감소(리랭커 병용 시 67%). 부분셋으로 파일럿 권장.
- 상호참조가 많은 법률문서엔 late chunking도 고려.

## 인덱스 분리 원칙
- **정적 대량갱신 코퍼스(판례/법령)**와 **지속쓰기 매터문서 코퍼스**를 하나로 합치지 말 것 — 라이프사이클·신뢰경계·갱신주기가 다름. 분기별 벌크 재구축이 사용자 실시간 쓰기와 같은 인덱스에서 충돌하면 락/손상 위험.
- **매터 격리는 반드시 물리적 분리**(매터당 별도 DB 파일/데이터셋). 필터 기반 격리(공유 인덱스 + `WHERE matter_id=` 또는 프롬프트 지시)는 위험 — ANN 사후필터가 예측 불가하게 동작할 수 있고, 프롬프트에 의존한 격리는 논리적 결함(법률제품에서 매터 A 문서가 매터 B에 노출되면 곧 기밀유지 위반). 물리적 분리 시 오프보딩도 파일 삭제 한 번으로 단순.

## 하이브리드 검색 (BM25+벡터) — 법률 문맥에서 필수
벡터만으론 정확한 조번호·인용을 못 잡음(의미적으로 가깝지만 다른 조항과 헷갈릴 수 있음) — LanceDB와 SQLite FTS5 둘 다 네이티브로 지원.

---

## 함정(Pitfalls) 요약

| 심각도 | 함정 | 결과 | 대응 |
|---|---|---|---|
| Critical | 매터 격리를 공유인덱스 필터링으로 구현 | 매터 A 문서가 매터 B에 노출(기밀유지 위반) | 매터당 물리적 별도 DB파일, 자동테스트로 교차노출 0건 검증 |
| Critical | 다중백만 청크 판례코퍼스에 브루트포스(sqlite-vec) 사용 | 수초 지연 또는 RAM 압박 | 대량 정적 코퍼스엔 온디스크 ANN(LanceDB) |
| Major | 모델별 쿼리/문서 프리픽스·정규화 누락 | 검색품질 조용히 저하(에러 없음) | 모델카드의 프리픽스/거리metric 정확히 준수 |
| Major | 인덱스 구축 시와 다른 임베딩모델/버전/차원으로 쿼리 | 무의미한 유사도 점수 | 임베딩모델 id+버전+차원+metric을 인덱스와 함께 고정 |
| Major | 청크 텍스트/외부URL만 저장(원문 로컬 미보관) | 오프라인 인용열람 불가(요구사항 위반) | 원문 전체+안정적 위치앵커(문자오프셋 등)를 로컬 보관 |
| Major | 정적 코퍼스+매터코퍼스를 한 인덱스에 결합 | 갱신충돌, 격리보장 어려움 | 별도 인덱스 유지 |
| Major | "명백히 법률특화"인 임베딩모델을 라이선스/오프라인 확인 없이 채택 | voyage-law-2는 API전용, EmbeddingGemma는 비OSI 라이선스 | 오프라인 구동+Apache-2.0 모델만(Qwen3/BGE-M3/Nomic) |
| Major | 판례/법령 고정크기 청킹 | 조항 경계가 끊겨 신뢰성 저하 | 구조인식 청킹+메타데이터 |
| Minor | 불안정한 "임베디드" 스토리(Qdrant local/DuckDB VSS/Milvus Lite) 선택 | 데이터손실/스케일한계/Windows 미지원 | LanceDB 또는 sqlite-vec+FTS5 선택 |
| Minor | PDF/DOCX 추출 품질 무시 | OCR오류·머리글/바닥글이 청크에 섞임 | 레이아웃인식 추출+OCR폴백 |

## Deprecated
- Chroma DuckDB+Parquet/ClickHouse 백엔드 → SQLite 메타데이터스토리지(0.4+), `PersistentClient()`(외부인증은 별도 필요)
- LangChain 모놀리식 임베딩 임포트 → provider 패키지(`langchain_huggingface` 등)
- "Naive RAG"(단일 dense top-k) → 하이브리드+리랭킹+contextual retrieval이 기본 기대치
- DuckDB VSS HNSW 영속성 → 아직 실험적(WAL 복구 미구현), 분석용/실험용으로만

## 리서치 갭
- **결정적 미확인**: 텍사스 판례 실제 청크 수(대상 하드웨어 기준) — 이 숫자가 브루트포스 vs ANN을 결정. 실측 벤치마크 필요.
- sqlite-vec의 1M-10M 벡터 규모 브루트포스 레이턴시 실측 벤치마크 부재.
- Qwen3-Embedding-0.6B vs EmbeddingGemma vs BGE-M3의 미국/텍사스 법률 검색 특화 head-to-head 벤치마크(LegalBench-RAG/CLERC 등) 부재 — MTEB는 일반영역 점수.
- 텍사스 법령을 CourtListener 경유로 소싱할지 별도 출처로 할지, 갱신주기는 판례와 동일한지 여부 미조사(벡터스토어 범위 밖).
- sqlite-vec는 pre-1.0·사실상 단독 유지보수자 — ANN 인덱스 출시 일정 확정 안 됨(로드맵 이슈 #25만 존재), 장기 유지보수 리스크로 고려.

## 주요 출처
- https://github.com/lancedb/lancedb
- https://alexgarcia.xyz/sqlite-vec/features/vec0.html
- https://github.com/asg017/sqlite-vec/issues/25 (ANN 로드맵 이슈)
- https://huggingface.co/BAAI/bge-reranker-v2-m3
- https://ai.google.dev/gemma/terms (EmbeddingGemma 라이선스)
- https://www.anthropic.com/news/contextual-retrieval
- https://www.pinecone.io/learn/series/vector-databases-in-production-for-busy-engineers/vector-database-multi-tenancy/
- https://www.courtlistener.com/help/api/bulk-data/
