## 12) Open Questions & Risks

| ID | Question/Risk | Impact | Mitigation | Owner |
|---|---|---|---|---|
| OQ-002 | 로컬 LLM 최소 하드웨어 사양이 실제 타깃(구형 사무실 PC)과 충돌 가능성 | H | 구현 초기 실기기 벤치마크로 확정 | Eng |
| OQ-003(수치) | 커버리지갭 확신도 임계값 정확한 수치 | M | QA 테스트셋 구축 후 캘리브레이션(태스크화 예정) | Eng |
| OQ-004 | "2시간 이내 비전문가 설치" 목표 미검증 | M | 파일럿 단계 실사용자 테스트 | Design+Eng |
| AR-001 | 리랭커(bge-reranker) 활성화 여부 미결 — 법률벤치마크는 부정적, 일반조사는 파일럿 권장 | M | 자체 데이터 A/B 테스트(구현 초기) | Eng |
| AR-002 | CourtListener 벌크데이터가 "Membership API 상업이용 제한"에서 실제로 제외되는지는 추론이지 FLP의 확정 문서 아님 | H(상용 출시 전) | FLP 서면확인 요청, 출시 전 필수 게이트 | Eng+Legal |
| AR-003 | TLC 법령 데이터 상업적 재배포 명시적 허가 문서 미확보(명시적 금지도 없음) | H(상용 출시 전) | TLC 서면확인 요청, 출시 전 필수 게이트 | Eng+Legal |
| AR-004 | Qwen3 계열이 텍사스 법률질의에 최적인지 미검증 — 대안모델 비교 안 됨 | M | `/groundwork:swarm-design-architecture`로 추후 비교평가 | Eng |
| AR-005 | 3-4B 폴백 모델의 RAG 그라운딩 실사용 적합성 미검증 | M | 실제 텍사스 법률질의 A/B 테스트 | Eng |
| AR-006 | 양자화가 인용 충실도(citation faithfulness)에 미치는 영향 법률 도메인 특화 실측 없음 | M | 자체 QA 테스트셋으로 실측(범용 벤치마크는 "무관"이라 하나 법률 인용 전용 검증 아님) | Eng |
| AR-007 | 판례/법령 무결성 대사(diff) 파이프라인 구체 구현 미정 | M | 태스크 생성 단계에서 구체화 | Eng |
| AR-008 | 사업성(WTP) 검증은 이 아키텍처 범위 밖 — PRD 전제상 재검토 안 함 | - | 해당 없음(의도적 범위 제외) | - |

**OQ-002 status (TASK-012):** 첫 토큰 지연 측정 메커니즘은 구현·단위테스트 완료. `tests/integration/llmModel.integration.test.ts`가 `LLM_MODEL_PATH` 지정 시 실제 GGUF로 로딩·생성해 `firstTokenLatencyMs`/`totalDurationMs`를 기록하는 구조(현재 개발환경엔 실 모델이 없어 스킵됨). 실측 수치(25초/45초 목표 대비)는 실 GGUF + 대표 상위/폴백 하드웨어 확보 후 별도로 수집 필요 — 아직 미확정이며 임의 수치를 기재하지 않음.
