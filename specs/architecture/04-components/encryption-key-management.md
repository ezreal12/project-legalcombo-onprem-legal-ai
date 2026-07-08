### 4.4 암호화/키관리
**Responsibility:** 매터 문서·감사로그·검색 인덱스 메타데이터의 저장 시 보호.
**Technology:** SQLCipher(AES-256-CBC+HMAC-SHA512, PBKDF2)로 SQLite 기반 스토어(감사로그+벡터메타) 암호화. libsodium `crypto_secretstream`(XChaCha20-Poly1305)로 업로드 문서 파일 암호화. Envelope encryption: 랜덤 DEK 1개 + **2개 KEK 슬롯**(① OS 자격증명 저장소 기본, ② 설치 시 1회 발급되는 인쇄용 복구코드 필수). 3번째 슬롯(사용자 지정 비밀번호)은 v1 범위 밖.
**Interfaces:** App Shell의 `safeStorage`로부터 KEK 슬롯1 접근, 온보딩 흐름에서 복구코드 발급.
**Key Design Notes:** SQLCipher는 OS별 크로스컴파일 대신 사전 번들된 바인딩(`better-sqlite3-multiple-ciphers`) 사용 — 솔로 개발자의 빌드 부담 최소화. 목적은 "해킹 방지"가 아니라 (a) 노트북 분실/도난 시 정보보호, (b) 변호사 업계 최소 윤리기준(ABA Model Rule 1.6(c), Op. 477R) 충족.

**구현 순서 제약(2026-07-07, 태스크 생성 리서치 발견 — §4.3 sqlite-vec와의 연결점):** `better-sqlite3-multiple-ciphers`가 암호화(`PRAGMA key`)와 확장로드(`loadExtension`, sqlite-vec에 필요)를 한 바이너리에서 동시에 제공하는 유일한 주류 패키지. 단 **반드시 "연결 열기 → `PRAGMA key` 설정 → `loadExtension` → 가상테이블 생성" 순서를 지켜야 함** — 키 설정 전에 확장을 로드하면 SQLite 3.48+ 기준 실패한다는 게 공식 FAQ에 문서화되어 있음. 이 조합이 패키징된 Windows Electron 빌드에서 실제 동작하는 엔드투엔드 검증 사례는 발견 못함(리서치 갭) — M1 마지막 태스크로 스파이크 검증 필요.
**Related Requirements:** PRD §2 Security, PRD-MTR-REQ-001.
