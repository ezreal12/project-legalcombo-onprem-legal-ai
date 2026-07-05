# HN — "Production RAG: what I learned from processing 5M+ documents"

HN URL: https://news.ycombinator.com/item?id=45645349 (직접 접근은 봇차단, hn.algolia.com API 경유로 확보)
원 블로그: https://blog.abdellatif.io/production-rag-processing-5m-documents
제출자: tifa2up, 포인트 551
접근일자: 2026-07-03 (algolia API 경유, 코멘트 원문 요약)

## 주요 댓글(계정별, algolia API 경유 요약 — 원문 대조 미완료로 참고용)
- manishsharan: "Chunking strategy is a big issue. I found acceptable results by shoving large texts to gemini flash and have it summarize and extract chunks..." Anthropic Contextual Retrieval 언급, LangChain 회피 언급.
- jascha_eng: 리랭커는 "finetuned small models, they're cheap and very fast compared to an additional GPT-5 call" — 레이턴시 이슈 해결책으로 언급.
- alansaber: 벡터스코어링과 LLM 관련성 평가를 순차가 아닌 병렬로 실행 권장 — "vector scoring could cut off something that an LLM will score as relevant."
- leetharris: "Embedding based RAG will always just be OK at best. It is useful for little parts of a chain or tech demos, but in real life use it will always falter." — 임베딩 기반 검색 자체의 한계에 대한 회의적 시각.
- mediaman: "For the searches we use hybrid dense + sparse bm25, since dense doesn't work well for technical words" — 기술용어에 대한 순수 벡터검색 약점.
- pietz: Classic RAG(User→Search→LLM→User) vs Agentic RAG(User↔LLM↔Search) 구분, 에이전틱 방식이 우월하다는 주장.
- badlogic: "Query expansions and non-naive chunking give the biggest bang for the buck, with chunking being the most resource intensive task." — 청킹이 가장 리소스 집약적인 작업이라는 지적.
- esafak(OP 본인, agentset.ai 운영): "gets you something working quite well out of the box" — ⚠️ 벤더 자기 홍보(자사 제품 agentset.ai) 발언이므로 독립 커뮤니티 신호로 카운트하지 않음.

## 규칙1 — 접근 실패 체크리스트
- [ ] https://news.ycombinator.com/item?id=45645349 (직접 페이지) — WebFetch(HTTP 429), browsermcp("Sorry." 봇차단) 둘 다 실패 — 2026-07-03. algolia API 경유 요약으로 대체(원문 재확인 필요).

## 요약 페인포인트(참고/교차검증용)
- 청킹 전략이 리소스 집약적이고 가장 큰 병목(badlogic, manishsharan) — Reddit 클러스터 2("chunking cuts sentence mid-thought")와 교차 확인됨(플랫폼 독립).
- 순수 벡터임베딩 검색이 기술용어(정확 식별자류)에 약함 → 하이브리드(BM25+dense) 필요(mediaman) — Reddit 클러스터 1("version number 문제")과 동일 계열, 독립 플랫폼 교차확인.
