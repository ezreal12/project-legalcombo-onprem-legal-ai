## 8) Infrastructure & Deployment

전통적 클라우드 환경(Dev/Staging/Prod) 개념이 적용되지 않는 단일 사용자 오프라인 데스크톱 배포다. 대신:

| 채널 | 목적 |
|---|---|
| 내부 알파 | 개발자 자체 검증 |
| 텍사스 솔로 변호사 소수 파일럿 | 실사용 하드웨어/설치 흐름 검증(OQ-004 포함) |
| 텍사스 GA | 정식 배포 |

빌드 파이프라인: electron-builder(NSIS) 설치파일 빌드 → Azure Artifact Signing 서명 → 배포. CI는 OS별 네이티브 빌드(SQLCipher 크로스컴파일 회피, §4.4 참조).
