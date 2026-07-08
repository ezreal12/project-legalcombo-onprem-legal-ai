## 7) Security Architecture

### 7.1 Authentication & Authorization
없음(의도적) — PRD-DISC 결정(2026-07-06)에 따라 자격 검증·로그인 게이트를 두지 않음. 디스클레이머 확인(1회성)만 존재.

### 7.2 Data Protection
§4.4, §4.5 참조(SQLCipher+libsodium+envelope key, 해시체인+서명).

### 7.3 Network Security
런타임 네트워크 통신이 원천적으로 없으므로 VPC/방화벽/WAF 등 전통적 네트워크 보안 항목은 해당 없음. 유일한 공격 표면은 로컬 파일시스템 접근(물리적 기기 탈취 시나리오) — §4.4로 대응.
