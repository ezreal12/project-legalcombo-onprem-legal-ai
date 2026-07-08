## 6) Integration Architecture

### 6.1 External Integrations (배치/설치 시점 전용 — 런타임 통신 없음)

| System | Protocol | Purpose | 갱신주기 | Failure Handling |
|---|---|---|---|---|
| CourtListener 벌크데이터 | HTTPS 정적 파일(S3) | 판례 코퍼스 확보 | 분기(3/6/9/12월 말) | 실패 시 기존 코퍼스 유지, 사용자에게 갱신 실패 고지 |
| TLC statutes.capitol.texas.gov | HTTPS 정적 파일(JSON 매니페스트+zip) | 법령 코퍼스 확보 | 입법회기 연동(비정기) | 동일 |
| 소프트웨어 업데이트 확인 | HTTPS(선택적) | 앱 자체 업데이트 | 사용자 트리거 | PRD가 허용하는 유일한 런타임 통신 |

### 6.2 Internal Communication
단일 프로세스 Electron 앱 내 IPC(메인↔렌더러) + 로컬 프로세스 간 통신(App Shell ↔ llama.cpp 사이드카, localhost API). 외부 노출 네트워크 포트 없음.
