# r/LangChain — "People working with RAG — what changed in the last 6 months?"

URL: https://www.reddit.com/r/LangChain/comments/1s7lhm1/people_working_with_rag_what_changed_in_the_last/
접근일자: 2026-07-03
게시일: "3개월 전"(다수 댓글), 일부 "1개월 전"(ReplyFeisty4409) — 약 2026-04~06, 12개월 이내 최신.
투표 86 / 댓글 38

## 주요 댓글(발췌, 원문 그대로 — 계정별 독립 발언)

- Sad_Limit_3857: "For us, the biggest change was realizing: RAG breaks at business logic, not retrieval. It works great for lookup-style Q&A, but struggles with: aggregation / joins across documents / implicit relationships. So we started combining it with structured data/graph layers instead of pushing retrieval harder."
- Akki007k6: "Traditional RAG is good but at volumes what you would need is a more sophisticated way to return accurate responses... If the question involves aggregation or multiple complex relationships, it fails. Now, Pivot to a different architecture similar to graph-RAG."
- lostminer10: "Traditional RAG works for simple lookup, but it breaks down for reasoning-heavy and agentic workflows... richer retrieval layers that capture implicit and cross-document relationships through graphs, temporal signals, and entity linking."
- ReplyFeisty4409: "6-12 months ago most discussions were about chunking, embeddings, rerankers, hybrid search, graph RAG, etc. More recently I've seen teams realizing that many failures attributed to retrieval were actually data modeling problems. Questions like: how much did we spend this year? which contracts are expiring next quarter? how has this metric evolved over time? look like RAG questions at first, but often turn out to require structured state, aggregations, and querying rather than better retrieval." — ⚠️같은 계정이 답글에서 "I'm created an OSS project to solve this" 언급 → 벤더 자기홍보 가능성, 카운트에서 제외(문제서술 자체는 참고자료로만 사용).
- a33ka: "One thing nobody mentioned yet — as RAG becomes agentic, the audit problem gets real. When it was simple retrieve-and-stuff, you could trace exactly what chunks went into the prompt. Now with query rewriting, multi-step retrieval, reranking, and agent decisions about what to fetch next — good luck explaining to anyone why the system gave a specific answer. For regulated industries this is a dealbreaker. If your AI makes a credit decision or a medical recommendation and you can't reconstruct the retrieval path, you have a compliance problem regardless of how accurate the answer was."
- RoggeOhta: "biggest change I've seen is reranking going from 'nice to have' to mandatory. we added a cross-encoder reranker and accuracy jumped like 20% overnight. the retrieval part was never actually the bottleneck, it was ranking what you retrieved... six months ago you were eyeballing results, now there are actual frameworks for measuring retrieval quality."
- mrtrly: "people stopped optimizing for retrieval accuracy and started optimizing for what the model actually uses. Turns out a perfect top-1 hit means nothing if the model ignores it."
- morbmo: "people stopped treating embeddings as the whole game — metadata, graph, and keyword now sit alongside vectors as first-class retrieval layers, and pure-vector RAG reliably loses on enterprise corpora that have any ontology at all."
- OkDeparture3012: "the complexity tax is real - more models in the chain means extra latency hits even if accuracy improves. Query rewriting helps but then you're dealing with cascade failures where a bad rewrite tanks everything downstream."
- Fun_Nebula_9682: "built a memory system for an ai coding tool and went sqlite + fts5 instead of chroma/pinecone. keyword matching actually finds what you need more reliably for structured data."

## 요약 페인포인트
6. RAG가 집계(aggregation)·문서 간 조인·암묵적 관계·다단계 추론 질의에서 구조적으로 실패 — "룩업형 Q&A"만 잘함. 구조화 데이터/그래프 레이어 병행 필요.
7. 에이전틱/멀티스텝 RAG(쿼리 재작성·리랭킹·에이전트 판단)로 갈수록 "어떤 근거로 이 답을 냈는지" 감사(audit)·추적이 불가능해짐 — 규제산업(신용평가·의료)에서 컴플라이언스 문제로 직결.
8. 리랭커(cross-encoder) 부재 시 정확도 손해가 컸고, 리트리벌 자체보다 "가져온 것 중 무엇을 실제로 쓰는지"(랭킹) 최적화가 병목이라는 인식 전환.
