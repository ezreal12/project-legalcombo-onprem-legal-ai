# HN — "Ask HN: Are we pretending RAG is ready, when it's barely out of demo phase?"

URL: https://news.ycombinator.com/item?id=44701172 (원문 직접 fetch는 HTTP 429/봇차단으로 실패 — hn.algolia.com API로 재조사 성공)
접근일자: 2026-07-03 (algolia API 경유)
게시자(제출): TXTOS

## 원문 요지(AI 요약 경유 — 직접 원문 재확인 필요, 아래 "규칙1 미확인" 참고)
- 원 포스트: RAG 시스템이 "irrelevant chunks, hallucinations, shallow query rewriting, no memory loop"에 시달리며 "stuck in prototype land pretending to be production" 아니냐는 질문.
- kingkongjaffa: 수천명 사용자에게 서비스 중인 RAG 제품에서 "RAG 단독으로는 불충분", 손으로 작성한 프롬프트 체인(branching decision tree)을 사용.
- TXTOS(재답변): "real humans asking weird followups"가 컨텍스트 윈도우를 혼란스럽게 만듦 → semantic routing으로 "어떤 프롬프트 체인이 존재할 자격이 있는지" 결정.
- mikert89: RAG는 이미 여기저기서 잘 작동한다고 반박.
- TXTOS(재답변): "users go off-script"할 때 엣지케이스 발생, "whole RAG stack" 예기치 않게 실패.
- moomoo11: 순수 RAG 대신 OS/ES + AI로 정확한 쿼리를 만드는 방식을 제안. 그래프DB 기반 감사로그 시스템으로 60~100시간 프롬프트 튜닝 후 거의 완벽한 정확도 달성했다고 언급.

## 규칙1 — 접근 실패 체크리스트
- [ ] https://news.ycombinator.com/item?id=44701172 (직접 페이지) — WebFetch(HTTP 429), browsermcp(HN 자체 "Sorry." 봇차단/레이트리밋 페이지) 둘 다 실패 — 2026-07-03. hn.algolia.com API로 대체 확보(원문 텍스트 아님, AI 요약 경유이므로 인용문의 정확한 원문 대조는 미완료).

## 요약 페인포인트(참고용, 코멘트 원문 재확인 필요 — 정성적 참고로만 사용)
- 순수 RAG가 "각본대로(on-script)" 아닌 실사용자 질의(오프스크립트, 팔로우업)에서 깨짐 → 수작업 프롬프트 체인/시맨틱 라우팅으로 보완해야 함.
