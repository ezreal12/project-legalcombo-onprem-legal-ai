# r/LangChain — "LLM costs are killing my side project - how are you handling this?"

URL: https://www.reddit.com/r/LangChain/comments/1pihi41/llm_costs_are_killing_my_side_project_how_are_you/
접근일자: 2026-07-03
게시일: "7개월 전" (약 2025-12 경, 12개월 이내 — 최신)
투표 247 / 댓글 275

## OP 본문(그대로)
> I'm running a simple RAG chatbot (LangChain + GPT-4) for my college project.
> The problem: Costs exploded from $20/month → $300/month after 50 users.
> I'm stuck: - GPT-4: Expensive but accurate - GPT-4o-mini: Cheap but dumb for complex queries - Can't manually route every query
> How are you handling multi-model routing at scale? Do you manually route or is there a tool for this?
> For context: I'm a student in India, $300/month = 30% of average entry-level salary here.
> Looking for advice or open-source solutions.

## 주요 댓글(발췌, 원문 그대로)
- NexusPioneer: "I'd treat the cost like a performance bug. Do you have monitoring set up to see where the tokens are going? You might find 80% of your bill is coming from 20% of the queries (or huge context windows) that you can optimize first."
- dinkinflika0: "If you're pulling 10 docs and only 3 are useful, you're wasting tokens. Better retrieval = smaller context = lower cost." — ⚠️계정 바이오 미확인, 특정 제품(관측성/게이트웨이 툴) 홍보 계정일 가능성 있어 보수적으로 "미확인, 벤더 가능성 있음" 태그. 카운트에서 보수적으로 제외.
- attn-transformer: "Evaluate your prompts. Very likely you can drastically reduce token usage. If the mini model isn't good enough then your prompt sucks unless you're requiring some advanced reasoning."
- euklides: "We're all just door-to-door token salesmen now." (커뮤니티 정서를 보여주는 촌평)
- RustinWolf / 다수: 근본 원인은 "무과금 모델(freemium)로 원가를 감당 못 함" — 다만 이건 RAG 고유 문제라기보다 일반 LLM SaaS 원가구조 문제. RAG 고유 요소는 "리트리벌이 불필요하게 많은 청크를 당겨써서 토큰 낭비"(dinkinflika0, 제외 처리했지만 논리 자체는 다른 whole-thread 맥락과 일치) + 모델 라우팅 필요성.

## 요약 페인포인트
5. RAG 프로덕션 운영비(토큰) 폭증 — 특히 리트리벌이 필요 이상의 청크를 가져와 컨텍스트가 커지고 비용이 커짐. 저가·저성능 모델과 고가·고성능 모델 사이 쿼리 복잡도 기반 라우팅 자동화 도구 부재.
