## 2) Architectural Drivers

### 2.1 Business Drivers (PRD §1)
- 텍사스 솔로/소형 로펌 변호사(및 자격 제한 없는 일반 사용자)에게 완전 온프레미스 법률 리서치 도구 제공
- 매터 자료를 외부 유출 없이 안전하게 검토·질의 (JTBD 1)
- 질의·참조자료를 언제든 다시 확인·복기 (JTBD 2, 2026-07-07 개정 — 법적 증거 포지셔닝 아님)
- 텍사스 GA 우선, 타 주 확장은 v1 비목표

### 2.2 Quality Attributes (PRD §2 NFR)

| Attribute | Requirement | Architecture Response |
|---|---|---|
| Isolation | 매터 단위 문서 격리, 인스턴스당 단일 사무소 | sqlite-vec 매터당 별도 DB 파일(물리적 분리) — DR-003 |
| Identity | 없음 — 접근 게이트 없이 설치 즉시 사용 | PRD-DISC 디스클레이머만, 인증 계층 자체가 존재하지 않음 |
| Security | 저장 시 암호화, 감사로그 위변조 증명 | SQLCipher+libsodium+envelope key — DR-004; 해시체인+Ed25519 — DR-005 |
| Privacy | 설치 후 외부 네트워크 통신 없음(SW 업데이트 확인 제외) | 런타임 통신 전면 차단, 데이터 수집은 설치/갱신 시점의 배치 작업으로 한정 — §6 |
| Latency | 상위티어 첫토큰<25s(CPU기준) / 폴백티어 첫토큰<45s(잠정 목표, 리서치 실측 프리필 18-57s+ 근거) | 숫자를 줄이기보다 진행률 UI로 지연을 정직하게 노출하는 것이 충족 전략 — DR-002, DR-008. 실기기 벤치마크 전 설계 목표, OQ-002로 검증 예정 |
| Auditability | append-only, 수정/삭제 불가 | DB 트리거로 UPDATE/DELETE 차단 + 해시체인 — DR-005 |
| Compliance | "법률자문 아님" 디스클레이머, 자격 제한 없음 | PRD-DISC(변경 없음, 아키텍처 영향 낮음) |

### 2.3 Constraints
- **팀 규모**: 솔로 개발자 1인 — 모든 결정에서 장기 유지보수 부담을 1급 기준으로 취급
- **타깃 하드웨어**: IT 인력 없는 솔로 변호사의 구형 사무실 PC 가능성 — GPU 미보장, CPU 전용 구동 필수
- **완전 오프라인**: 클라우드 인프라, SaaS 백엔드, 런타임 API 호출 전면 배제
- **데이터 라이선스**: 상용 판례/법령 DB(Westlaw/Lexis) 사용 불가 — 공공영역 소스만(CourtListener, TLC)
