## 12) Open Questions & Risks

| ID | Question/Risk | Impact | Mitigation | Owner |
|---|---|---|---|---|
| OQ-002 | 로컬 LLM 최소 하드웨어 사양이 실제 타깃(구형 사무실 PC)과 충돌 가능성 | H | 구현 초기 실기기 벤치마크로 확정 | Eng |
| OQ-003(수치) | 커버리지갭 확신도 임계값 정확한 수치. TASK-014 구현상 `topConfidence`가 쿼리별 최대정규화 점수라 non-empty 검색결과에서는 사실상 상수(≈1.0)에 가까워, 이 값을 캘리브레이션해도 오프토픽 결과를 걸러내지 못함 — 신뢰도 신호를 절대 스케일로 바꾸지 않는 한 이중 방어의 신뢰도 축은 사실상 "검색결과 없음" 케이스로 국한됨(DR-007 Implementation note 참조) | M | QA 테스트셋 구축 후 캘리브레이션 → **TASK-029 완료**(하단 status 참조: 0.6 확정, FLAT 곡선, 환각률 0); 신뢰도 신호 자체의 절대화 여부는 별도 검토 필요 | Eng |
| OQ-004 | "2시간 이내 비전문가 설치" 목표 미검증 | M | 파일럿 단계 실사용자 테스트 | Design+Eng |
| AR-001 | 리랭커(bge-reranker) 활성화 여부 미결 — 법률벤치마크는 부정적, 일반조사는 파일럿 권장 | M | 자체 데이터 A/B 테스트(구현 초기) | Eng |
| AR-002 | CourtListener 벌크데이터가 "Membership API 상업이용 제한"에서 실제로 제외되는지는 추론이지 FLP의 확정 문서 아님 | H(상용 출시 전) | FLP 서면확인 요청, 출시 전 필수 게이트 | Eng+Legal |
| AR-003 | TLC 법령 데이터 상업적 재배포 명시적 허가 문서 미확보(명시적 금지도 없음) | H(상용 출시 전) | TLC 서면확인 요청, 출시 전 필수 게이트 | Eng+Legal |
| AR-004 | Qwen3 계열이 텍사스 법률질의에 최적인지 미검증 — 대안모델 비교 안 됨 | M | `/groundwork:swarm-design-architecture`로 추후 비교평가 | Eng |
| AR-005 | 3-4B 폴백 모델의 RAG 그라운딩 실사용 적합성 미검증 | M | 실제 텍사스 법률질의 A/B 테스트 | Eng |
| AR-006 | 양자화가 인용 충실도(citation faithfulness)에 미치는 영향 법률 도메인 특화 실측 없음 | M | 자체 QA 테스트셋으로 실측(범용 벤치마크는 "무관"이라 하나 법률 인용 전용 검증 아님) | Eng |
| AR-007 | 판례/법령 무결성 대사(diff) 파이프라인 구체 구현 미정 | M | 태스크 생성 단계에서 구체화 | Eng |
| AR-008 | 사업성(WTP) 검증은 이 아키텍처 범위 밖 — PRD 전제상 재검토 안 함 | - | 해당 없음(의도적 범위 제외) | - |

**OQ-003 status (TASK-029, 캘리브레이션 완료):** 레이블링된 텍사스 법률질의 QA 테스트셋(`tests/fixtures/qa/texasLegalQa.ts` — 코퍼스내 답변가능·비어있지않은 오프토픽·코퍼스밖 무overlap·real+fabricated 혼합의 4개 시나리오)과 실측 캘리브레이션 하네스(`tests/unit/rag/coverage/calibration/texasQaCalibration.test.ts`)를 구축해 실제 오프라인 LanceDB 인덱스로 확신도 임계값을 실측했다.

- **확정 수치:** `confidenceThreshold = 0.6` 유지(`DEFAULT_COVERAGE_GAP_CONFIG`). "provisional"에서 "calibrated"로 확정.
- **근거(FLAT 곡선):** `[0,1]` 구간을 0.05 간격으로 스윕한 결과 혼동행렬이 모든 임계값에서 동일한 **평탄(flat) 곡선**으로 실측 확인됨(`calibrateThreshold`가 `flatConfidenceCurve=true` 보고). `topConfidence`가 쿼리별 최대정규화(TASK-013)라 non-empty 검색결과의 최상위 히트는 항상 ≈1.0이며, `topConfidence < threshold` 조건은 `[0,1]`의 어떤 임계값에서도 populated 히트에 대해 트립되지 않는다. 즉 이 임계값을 조정해도 분류가 바뀌지 않으므로 감으로 정밀 수치를 지어내지 않고 보수적 기본값을 유지하는 것이 정직한 결론이다.
- **부하 방어선(load-bearing defense):** 비어있지 않은 오프토픽 질의는 인용검증(TASK-015)이 유일하게 유효한 방어선임을 하네스가 실증한다(오프토픽·fabricated 케이스: `hitCount>0`, `topConfidence===1`이라 no-hits/low-confidence 미발동, `all-citations-unverified`만 발동해 정직하게 다운그레이드). 신뢰도 신호의 절대스케일화는 TASK-013 재설계 범위이며 DR-007에 따라 본 태스크 범위 밖.
- **인용 환각률(measured):** QA 테스트셋 전체에서 코퍼스에 없는 인용이 검증 통과 후 살아남은 사례 = **0건**(환각률 0). PRD-RSCH "코퍼스에 없는 문서 인용 0건" 수용기준 및 PRD-GAP 수용기준 충족.
- **지속 확장:** 테스트셋은 케이스를 추가하며 계속 확장 가능(품질 게이트). 실 임베딩모델·실 코퍼스 규모에서 재측정 시 곡선이 더 이상 평탄하지 않게 되면 `calibrateThreshold`가 가장 보수적인 zero-false-negative 임계값을 자동 추천한다.

**OQ-002 status (TASK-012):** 첫 토큰 지연 측정 메커니즘은 구현·단위테스트 완료. `tests/integration/llmModel.integration.test.ts`가 `LLM_MODEL_PATH` 지정 시 실제 GGUF로 로딩·생성해 `firstTokenLatencyMs`/`totalDurationMs`를 기록하는 구조(현재 개발환경엔 실 모델이 없어 스킵됨). 실측 수치(25초/45초 목표 대비)는 실 GGUF + 대표 상위/폴백 하드웨어 확보 후 별도로 수집 필요 — 아직 미확정이며 임의 수치를 기재하지 않음.
