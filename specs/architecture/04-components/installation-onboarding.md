### 4.8 설치/온보딩
**Responsibility:** IT 인력 없는 사용자가 커맨드라인 없이 설치를 완료하고, 이 과정 자체가 신뢰를 쌓는 첫 경험이 되게 함.
**Technology:** electron-builder(`extraResources`로 다중GB 모델 파일 ASAR 밖 비압축 동반 배포 — 2026-07-07 정정, DR-008 참조. Inno Setup 아님), Azure Artifact Signing(~$10/월)으로 코드서명. 설치 흐름: ①사양자동감지 → ②LLM모델은 설치파일에 내장(첫실행 다운로드 아님) → ③판례/법령 코퍼스는 설치 중 다운로드(진행률 표시) → ④디스클레이머 확인 → ⑤암호화 복구코드 발급·인쇄안내 → ⑥오프라인 사용 가능 확인.
**Key Design Notes:** "2시간 이내 비전문가 설치" 목표(OQ-004)는 설계로 확답 불가 — 실사용자 테스트로 사후 검증 대상. node-llama-cpp 네이티브 바이너리 서명(electron-builder 이슈 #7652/#7655 알려진 함정) 확인 필요 — 서명된 설치파일이 클린 윈도우 VM에서 정상 실행되는지가 수용기준.
**Related Requirements:** PRD-OBD-REQ-001~004.
