# ARCH: 위변조 증명 가능 append-only 감사로그 리서치

**조사일**: 2026-07-06
**목적**: `/groundwork:design-architecture` 5번 결정영역("감사로그 위변조 증명 구현") 근거자료
**신뢰도**: High

---

## 결론 요약

솔로 개발자가 실제로 만들고 유지보수할 수 있는, 완전 로컬 구동 패턴:

1. 각 이벤트를 SQLite append-only 테이블의 행으로 저장, `BEFORE UPDATE/DELETE` 트리거로 `RAISE ABORT` — 우발적 수정/앱버그 차단(보안경계는 아니고 방어계층).
2. 각 항목을 이전 항목 해시에 체이닝: `entry_hash = SHA-256(canonical(fields) || prev_hash)` — 사후 수정 시 체인이 끊겨 탐지 가능.
3. 체인 head를 주기적으로(또는 앱 종료/내보내기 시) **Ed25519**로 서명, 서명키는 OS 키체인/TPM/Secure Enclave에 보관(변호사가 키를 직접 다룰 필요 없음).
4. 온라인 상태일 때 기회적으로 **RFC 3161** 타임스탬프를 head 해시에 부여 — 계정불필요, 1회성 호출, 오프라인에서도 나중에 검증 가능.
5. 내보내기 = 로그행 + 해시체인 + Ed25519 서명 + 공개키 + 평문 검증안내서(수신자가 sha256+한 줄 명령으로 재검증 가능).

**법적 근거**: 법원이 이미 디지털증거를 해시값으로 인증하는 방식(FRE 902(14), Lorraine v. Markel)과 정합. **텍사스는 연방 FRE 902(13)/(14)를 채택하지 않음(Texas Rule 902는 (11)에서 끝남)** — 텍사스에서 올바른 근거는 **Rule 901(b)(9)**("정확한 결과를 내는 절차/시스템") + **Rule 803(6)/902(10)** 업무기록 예외.

---

## 🚨 정직해야 할 핵심 한계

**"위변조 불가능(tamper-proof)"이 아니라 "위변조 시 탐지 가능(tamper-evident)"**이 정확한 표현. 서명키가 같은 기기에 있는 한, **기기 소유자 본인이 일관된 가짜 이력을 재생성하고 재서명하는 것까지 암호학적으로 막을 순 없음**(서명 오라클을 소유자가 통제하기 때문). 해시체인+로컬서명은 제3자 변조·우발적 손상·사후 캐주얼 수정은 확실히 막지만, **소유자 본인의 사후조작(backdating)까지 막으려면 추가로 하드웨어 기반 비추출키(TPM/Secure Enclave) + TPM 단조카운터 + 기회적 외부 타임스탬프 앵커링**이 필요. 이 잔여 리스크는 법률맥락에서 보통 감내 가능한데, 로그가 "변호사 자신의 위증죄 하 선서 진술로 뒷받침되는 상시 업무기록"으로 제출되기 때문 — 암호화는 신뢰성을 높이고 미탐지 변조를 비현실적으로 만드는 역할이지, "누구도 위조 불가능"을 뜻하지 않음.

**마케팅/제품 문구에서 이 구분을 정확히 지켜야 함.**

---

## 설계 세부사항

### 스키마
- `audit_entry`: `seq`(자동증가 PK), `wall_time_utc`, `monotonic_seq`, `actor`, `event_type`, `payload_json`, `prev_hash`, `entry_hash`
- `checkpoint`: `seq`, `head_hash`, `signature`, `pubkey_id`, `tsa_token`(nullable), `created_utc`
- Genesis 항목은 고정 상수 `prev_hash` 사용. 서명키는 `pubkey_id`로 참조(OS 키체인 보관). 공개키는 앱과 모든 내보내기에 동봉.

### 왜 선형 해시체인(Merkle 트리 아님)
단일 사용자 로컬 로그엔 선형 체인이 충분한 위변조증명을 최소 코드로 제공. Merkle 트리는 대규모 로그의 효율적 포함증명이나 제3자 감사자의 부분집합 검증이 필요할 때(Certificate Transparency 사례)만 값어치가 있음 — 이 제품엔 과함. 법정에서 설명하기도 선형체인이 훨씬 쉬움.

### 왜 공개키 서명(HMAC 아님)
제품의 핵심 약속이 "법원/변협 누구든 공개키만으로 검증 가능"이므로 **Ed25519 같은 공개키 서명 필수**. HMAC 기반 forward-secure 로그(Schneier-Kelsey)는 검증자가 비밀키를 가져야 해서 "공개 검증" 약속이 깨짐.

### 순서/시각 신뢰
로컬 벽시계는 사용자가 임의 설정 가능 — **절대 신뢰하지 말 것**. 순서는 해시체인 자체가 정의, anti-rollback은 단조카운터(가능하면 TPM 단조카운터), "이 시점에 존재했음"의 유일한 암호학적 신뢰 근거는 RFC 3161 타임스탬프뿐.

---

## 함정(Pitfalls) 요약

| 심각도 | 함정 | 결과 | 대응 |
|---|---|---|---|
| Critical | 로컬키 기반 로그를 소유자에게도 "위조불가"라고 믿음/주장 | 허위 마케팅 리스크, 실제로도 소유자는 재서명 가능 | "위변조 탐지가능"으로 정확히 표현, TPM 비추출키+RFC3161 앵커링으로 방어선 강화 |
| Critical | 로컬 시스템시계를 시각 증거로 신뢰 | 시계 조작으로 허위 타임스탬프 생성 가능 | 해시체인=순서, 단조카운터=역행방지, RFC3161=신뢰가능 시각 |
| Critical | 비정규화(non-canonical) 해싱(쓰기/검증 시 직렬화 방식 상이) | 변조 안 된 데이터도 검증 실패 → 신뢰붕괴 | 고정 필드순서/인코딩/타임스탬프포맷 하나로 확정, round-trip 테스트 |
| Major | `synchronous=OFF` 또는 파일 직접복사 백업 | 전원차단 시 실제 손상 가능 | WAL+`synchronous=FULL`, `VACUUM INTO`/`sqlite3_rsync`로만 백업 |
| Major | 꼬리(최신 항목) 삭제는 체인 검증을 통과함(탐지 안 됨) | 로그가 불완전한데 온전해 보임 | 서명된 체크포인트에 head seq 기록, 체크포인트를 별도 위치에 보관(이메일 등) |
| Major | 로그를 "분쟁 대비용"으로만 포지셔닝 | FRE/TRE 803(6)(E) "소송예상 중 작성"으로 배척될 수 있음 | **모든 질의에 대해 일상적으로 자동 기록되는 정상 업무기록**으로 운영 — 이게 표준관행임을 문서화 |
| Major | 서명키 분실(기기고장/TPM초기화) | 과거 체크포인트는 검증 가능하나 새 서명 불가 | 내보내기에 pubkey_id 항상 동봉, 키 교체를 로그된 서명이벤트로 지원(구키가 신키 도입 서명), 공개키를 백업에도 보존 |
| Minor | MD5/SHA-1 사용 | SHA-1은 충돌공격 가능(깨짐) | SHA-256/512 + Ed25519 표준 사용 |

## Deprecated / 비권장
- MD5/SHA-1 무결성 해시 → SHA-256/512
- 롤백저널+`synchronous=OFF` → WAL모드+`synchronous=FULL/NORMAL`
- 이 용도에 Trillian/immudb/블록체인 도입 → 규모 불일치(서버인프라 필요), 개념(서명된 트리head, 일관성증명)만 차용

## 리서치 갭
- 법조계 전문가(텍사스 증거법/윤리 변호사)의 검증 필요 — 본 조사는 AI가 정리한 것이며 법률자문 아님
- 텍사스 변협 징계절차 각 단계(CDC 행정조사 vs 증거심리위원회 vs 지방법원 재심)별로 증거규칙 적용 범위가 다른데, 이를 단계별로 완전히 추적하지 못함
- 로컬 해시체인 로그가 실제 변협징계/특권방어 맥락에서 증거로 인정된 판례는 발견 못함(유추 적용 수준, "확정된 것"이 아님)
- TPM/Secure Enclave 세부사양은 OS/하드웨어마다 다름(TPM 없는 기기 존재) — 아키텍처 확정 시 플랫폼별 폴백 설계 필요
- 무료 RFC 3161 TSA(freetsa.org 등)의 장기 가용성/인증서체인의 수년 후 오프라인검증 가능여부는 완전 검증 안 됨 — 채택 시 캡처 시점에 전체 인증서체인 보관 + 복수 TSA 고려

## 주요 출처
- https://www.sqlite.org/howtocorrupt.html, https://www.sqlite.org/wal.html
- https://www.rfc-editor.org/rfc/rfc3161.html, https://www.freetsa.org/index_en.php
- https://jedisct1.github.io/minisign/ (Ed25519 서명 포맷)
- https://static.usenix.org/event/sec09/tech/full_papers/crosby.pdf (해시체인 로그)
- https://www.schneier.com/academic/paperfiles/paper-auditlogs.pdf (forward-secure 로그, HMAC 방식)
- https://texasevidence.com/article-ix/rule-901/, https://texasevidence.com/article-ix/rule-902/
- https://en.wikipedia.org/wiki/Lorraine_v._Markel_American_Insurance_Co.
