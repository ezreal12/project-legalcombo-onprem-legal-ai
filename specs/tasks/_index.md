# Tasks — On-Prem Texas Legal Research (legalcombo)

**최종 수정일:** 2026-07-07
**근거 문서:** `specs/product_specs.md`(PRD), `specs/architecture/`(아키텍처)

---

## 마일스톤 개요

| 마일스톤 | 사용자가 체감하는 결과물 | 상태 | 병렬화 메모 |
|---|---|---|---|
| M1 - 기반+보안 | 앱 실행, 디스클레이머 확인, 암호화키+복구코드 발급, 로컬 오류로그 동작 | **태스크 작성 완료** | TASK-001 완료 후 002~005는 병렬 가능 |
| M2 - 데이터 수집 파이프라인 | 판례+법령이 실제로 다운로드되어 검색 가능한 인덱스로 구축됨 | **태스크 작성 완료** | TASK-007(판례)·TASK-008(법령) 병렬 가능, TASK-001만 있으면 착수(M1 나머지 불필요) |
| M3 - 핵심 리서치 Q&A | 질문→검색범위 배너→답변+인용→인용검증→"모른다" 정직응답 전체 루프 동작 | **태스크 작성 완료** | TASK-012(LLM엔진)는 M2 전체와 독립 — M2와 동시 진행 가능 |
| M4 - 감사로그 | 모든 질의가 위변조탐지 가능한 형태로 기록·검색·내보내기 | **태스크 작성 완료** | M3(TASK-016) 완료 후 착수 |
| M5 - 매터 문서 | 사건 생성→문서 업로드→매터범위 질의→삭제 시 완전제거 | **태스크 작성 완료** | TASK-006(M1 스파이크) 완료 즉시 M3와 병렬 착수 가능 |
| M6 - 설치/온보딩 | 설치파일 하나로 사양감지→모델내장설치→코퍼스다운로드→디스클레이머→복구코드까지 완주 | **태스크 작성 완료** | M1~M5 통합, 가장 마지막 |

---

## Task Status

| # | Task | Milestone | Status | Blocked by |
|---|---|---|---|---|
| TASK-001 | Electron+TypeScript 프로젝트 스캐폴드 | M1 | Complete | None |
| TASK-002 | 봉투암호화 코어(DEK/KEK+SQLCipher) | M1 | Complete | TASK-001 |
| TASK-003 | 복구코드 발급 흐름 | M1 | Complete | TASK-002 |
| TASK-004 | 디스클레이머 게이트 | M1 | Complete | TASK-001 |
| TASK-005 | 로컬 오류로그 + 문제 신고하기 | M1 | Complete | TASK-001 |
| TASK-006 | 스파이크: 암호화+sqlite-vec 확장로드 검증 | M1 | Complete | TASK-002 |
| TASK-007 | 판례 벌크 다운로드+파싱(CourtListener) | M2 | Complete | TASK-001 |
| TASK-008 | 법령 다운로드+파싱(TLC) | M2 | Complete | TASK-001 |
| TASK-009 | 공통 청킹+Contextual Retrieval | M2 | Complete | TASK-007, TASK-008 |
| TASK-010 | 임베딩생성+LanceDB 인덱스구축 | M2 | Complete | TASK-009 |
| TASK-011 | 무결성 대사 파이프라인 | M2 | Complete | TASK-010 |
| TASK-012 | LLM 추론엔진 통합(utilityProcess) | M3 | Complete | TASK-001 |
| TASK-013 | 검색 오케스트레이터(하이브리드 검색) | M3 | Complete | TASK-010 |
| TASK-014 | 커버리지갭 판정기 | M3 | Complete | TASK-013 |
| TASK-015 | 인용 검증 레이어 | M3 | Complete | TASK-010 |
| TASK-016 | 질의응답 오케스트레이터+UI 통합 | M3 | In Progress | TASK-012, TASK-013, TASK-014, TASK-015, TASK-004 |
| TASK-029 | QA 테스트셋 구축+임계값 캘리브레이션 | M3 | Complete | TASK-014, TASK-015 |
| TASK-017 | 감사로그 기록 모듈 | M4 | Not Started | TASK-002, TASK-016 |
| TASK-018 | Ed25519 서명 체크포인트 | M4 | Not Started | TASK-017 |
| TASK-019 | 감사로그 검색+내보내기 UI | M4 | Not Started | TASK-017, TASK-018 |
| TASK-020 | 매터 CRUD+매터별 sqlite-vec 저장소 | M5 | Complete | TASK-006, TASK-002 |
| TASK-021 | 문서 업로드+파싱+libsodium 암호화 | M5 | Complete | TASK-020 |
| TASK-022 | 매터 범위 질의 통합 | M5 | In Progress | TASK-021, TASK-013 |
| TASK-023 | 매터 격리 검증 테스트 | M5 | Not Started | TASK-022 |
| TASK-024 | 설치단계 하드웨어 사양 자동감지 | M6 | Complete | TASK-012 |
| TASK-025 | electron-builder 패키징(모델 내장) | M6 | Complete | TASK-012, TASK-006 |
| TASK-026 | 설치단계 코퍼스 다운로드(진행률UI) | M6 | Complete | TASK-011, TASK-001 |
| TASK-027 | 설치 마법사 전체 흐름 조립 | M6 | In Progress | TASK-024, TASK-025, TASK-026, TASK-004, TASK-003 |
| TASK-028 | 클린 윈도우 VM 설치 검증 | M6 | Not Started | TASK-027 |

---

## 의존성 그래프 (M1)

```
M1: 기반+보안
├── TASK-001: 프로젝트 스캐폴드 ──────────────────────────┐
│                                                          │
│   (001 완료 후 아래 4개는 서브에이전트로 병렬 착수 가능)     │
├── TASK-002: 봉투암호화 코어 (depends: 001) ──┬───────────┤
│     ├── TASK-003: 복구코드 발급 (depends: 002)│           │
│     └── TASK-006: 스파이크 검증 (depends: 002)│           │
├── TASK-004: 디스클레이머 게이트 (depends: 001) ───────────┤
└── TASK-005: 오류로그 (depends: 001) ──────────────────────┘
```

**critical path:** TASK-001 → TASK-002 → TASK-006(스파이크, M2/M5 착수 전 필수) — 이 경로가 M1 전체 완료를 좌우함. TASK-003/004/005는 critical path 밖이라 지연되어도 M1 종료를 막지 않음.

## 의존성 그래프 (M2)

```
M2: 데이터 수집 파이프라인 (TASK-001 완료 즉시 착수 가능, M1 나머지 불필요)
├── TASK-007: 판례 다운로드+파싱 ──────┐
├── TASK-008: 법령 다운로드+파싱 ──────┤ (서브에이전트 병렬)
│                                      ├── TASK-009: 공통 청킹+Contextual Retrieval
│                                      │     └── TASK-010: 임베딩+LanceDB 인덱스구축
│                                      │           └── TASK-011: 무결성 대사
```

**critical path:** TASK-007/008(병렬) → TASK-009 → TASK-010 → TASK-011. TASK-009는 007/008의 출력 인터페이스만 먼저 합의되면 목업으로 병렬 개발 시작 가능.

## 의존성 그래프 (M3)

```
M3: 핵심 리서치 Q&A
├── TASK-012: LLM 추론엔진 (depends: 001만 — M2 전체와 독립, 병렬 가능) ──┐
│                                                                          │
M2 완료 ──► TASK-013: 검색 오케스트레이터 (depends: 010) ──┬──────────────┤
                  ├── TASK-014: 커버리지갭 판정기 (depends: 013)          │
                  └── TASK-015: 인용 검증 (depends: 010, 012는 목업병행) ──┤
                                                                            │
TASK-004(M1) ──────────────────────────────────────────────────────────► TASK-016: 오케스트레이터+UI 통합
                                                                     (depends: 012,013,014,015,004)
```

**critical path:** M2(007→…→010) → TASK-013 → TASK-014/015 → TASK-016. TASK-012는 이 경로와 병렬로 M1 직후 바로 시작 가능해, 전체 일정을 단축시키는 핵심 병렬 트랙.

## 의존성 그래프 (M4)

```
M4: 감사로그 (M3 TASK-016 완료 후 착수)
TASK-017: 기록모듈(depends: 002, 016) → TASK-018: 서명체크포인트(depends: 017) → TASK-019: 검색+내보내기UI(depends: 017,018)
```

## 의존성 그래프 (M5)

```
M5: 매터 문서 (TASK-006 완료 즉시 M3와 병렬 착수 가능)
TASK-020: 매터CRUD(depends: 006,002) → TASK-021: 문서업로드(depends: 020) → TASK-022: 매터범위질의(depends: 021, M3의 013) → TASK-023: 격리검증테스트(depends: 022)
```

## 의존성 그래프 (M6)

```
M6: 설치/온보딩 (M1~M5 대부분 통합 필요, 가장 마지막)
├── TASK-024: 사양감지(depends: 012) ──┐
├── TASK-025: 패키징(depends: 012,006) ┼──► TASK-027: 마법사 조립(depends: 024,025,026,004,003) ──► TASK-028: 클린VM검증
└── TASK-026: 코퍼스다운로드(depends: 011,001) ┘
```

**전체 critical path(요약):** TASK-001 → TASK-002 → TASK-006 → (M2: 007~011) → TASK-013 → TASK-014/015 → TASK-016 → TASK-017~019(M4, 선택적으로 M6과 순서교차 가능) → TASK-025/026 → TASK-027 → TASK-028. TASK-012(LLM엔진)와 M5(020~023)는 이 경로와 병렬로 진행해 전체 기간을 단축.

---

## 참고
- 전체 6개 마일스톤, 29개 태스크 작성 완료(2026-07-07). TASK-029는 검증 루프(PRD정합성 체크) 결과로 추가됨.
- Parking lot(보류 태스크)은 발생 시 `parking-lot.md`에 기록.
