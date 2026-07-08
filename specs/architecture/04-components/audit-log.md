### 4.5 감사로그
**Responsibility:** 모든 질의를 사용자 본인이 나중에 다시 확인·복기할 수 있도록 위변조 탐지 가능한 형태로 기록.
**Technology:** SQLite append-only 테이블(`BEFORE UPDATE/DELETE` 트리거로 `RAISE ABORT`), 항목 간 SHA-256 해시체인, 주기적 Ed25519 서명 체크포인트(서명키는 §4.4의 OS 자격증명 저장소 재사용 — 신규 키 인프라 불필요). 선형 체인 채택(Merkle 트리는 단일사용자 로컬 로그엔 과함).
**Interfaces:** 오케스트레이터가 매 질의 후 로그 항목 추가. UI에서 매터/기간 검색, PDF/CSV 내보내기(무결성 메타데이터 포함).

**스키마(PRD-AUD-REQ-001, PRD-GAP-REQ-002 반영):**

| 필드 | 설명 | 근거 |
|---|---|---|
| `entry_id` | 고유 ID(자동증가) | — |
| `user_id` | 질의자(v1 단일사용자라도 필드는 유지 — 향후 소규모팀 확장 대비) | PRD-AUD-REQ-001 |
| `matter_id` | 매터 식별자(nullable — 매터 무관 질의 가능) | PRD-AUD-REQ-001 |
| `timestamp` | 질의 시각 | PRD-AUD-REQ-001 |
| `query_text` | 질의 원문 | PRD-AUD-REQ-001 |
| `retrieved_sources` | 참조 출처(로컬 코퍼스 내 인용 ID 목록) | PRD-AUD-REQ-001 |
| `response_text` | 응답 원문 | PRD-AUD-REQ-001 |
| `coverage_gap` | boolean — 확신도 임계값 미달로 "못 찾음" 응답이었는지 | PRD-GAP-REQ-002 |
| `prev_hash` / `entry_hash` | 해시체인(DR-005) | — |

**매터 삭제와의 상호작용(PRD-MTR-REQ-003 vs PRD-AUD-REQ-002 긴장 해소):** 매터 삭제 시 업로드 문서·파생 인덱스는 완전 제거되지만(§4.3), **그 매터에 대한 과거 감사로그 항목은 삭제되지 않는다** — append-only 불변성(PRD-AUD-REQ-002)이 매터 삭제 요구(PRD-MTR-REQ-003)보다 우선한다는 것이 설계 원칙이다. 즉 `response_text`에 이미 기록된 내용은 매터 삭제 후에도 감사로그에는 남는다. 이는 의도적 트레이드오프이며, 매터 삭제 UI에서 "감사로그 기록은 별도로 남습니다"를 명시적으로 고지해야 함(향후 태스크).

**Key Design Notes:** **2026-07-07 정책 변경 — 이 로그는 법적 증거·공식 증빙자료로 포지셔닝하지 않는다.** 위변조 탐지 기술 자체는 저비용이라 유지(우발적 손상·버그 방지 목적)하되, TPM 기반 비추출키·RFC 3161 온라인 시각인증 같은 "법정 증거능력 강화" 전용 하드닝은 근거 소실로 v1 제외. "tamper-evident이지 tamper-proof는 아니다"(기기 소유자 본인의 사후 재서명까지는 암호학적으로 못 막음) — 마케팅 문구에서 이 구분 반드시 준수.
**Related Requirements:** PRD-AUD-REQ-001~004(2026-07-07 개정판).
