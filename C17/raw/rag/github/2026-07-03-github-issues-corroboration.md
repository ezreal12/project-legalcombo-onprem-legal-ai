# GitHub 이슈 — 교차확인용 (langchain / llama_index / haystack)

접근일자: 2026-07-03 전부 WebFetch로 원문 접근.

## run-llama/llama_index #14426 — "Multi Document Retriever not retrieving all information"
URL: https://github.com/run-llama/llama_index/issues/14426
날짜: 2024-06-27 (⚠️오래됨 — 12개월 초과, 약 25개월 경과)
작성자: VedantR3907
내용(요약): 약 50개 문서를 업로드했는데, 쿼리에 걸쳐 있는 정보 전체가 아니라 "가장 관련성 높은 하나의 문서" 정보만 반환됨. 여러 문서에 걸친 정보를 종합해서 보여주는 기능을 요청.
상태: Closed as not planned (question)
→ Reddit 클러스터6(집계/조인/다단계 실패)와 동일 패턴, 플랫폼 교차확인이나 날짜가 오래됨.

## deepset-ai/haystack #8754 — "Retriever did not return any results. But correct answer gets generated"
URL: https://github.com/deepset-ai/haystack/issues/8754
날짜: 2025-01-20 (⚠️오래됨 — 약 18개월 경과)
작성자: muhoroduncan
내용: "Retriever did not return any results.", "Prompt builder did not generate any output." 에러가 뜨는데도 LLM이 정확한 답을 생성. 여러 임베딩모델/LLM/top_k 조정 시도했으나 원인불명.
상태: Closed(information-needed)
→ Reddit 클러스터4(리트리벌/생성 평가 분리 안 되면 디버깅 어려움)의 극단적 사례: 로그/에러 메시지 자체가 신뢰 불가능해 디버깅이 더 어려움.

## deepset-ai/haystack #7870 — "Research and test different techniques to improve performance on table QA"
URL: https://github.com/deepset-ai/haystack/issues/7870
날짜: 2024-06-14 (⚠️오래됨)
작성자: mrm1001 (메인테이너, 내부 리서치 티켓 — 커뮤니티 자발적 불만이 아니라 유지보수팀 내부 태스크로 판단, 참고자료로만 사용, DP로 카운트 안함)
내용: recursive retriever, 청크 포맷팅, 청크에 요약 추가 등 테이블 QA 성능 개선 기법 검토 필요성.
상태: Closed as not planned

## run-llama/llama_index #14491 — "[Question]: Inaccurate Responses in RAG System Using LlamaIndex and Open-Source Models"
URL: https://github.com/run-llama/llama_index/issues/14491
날짜: 2024-07-01 (⚠️오래됨)
작성자: (WebFetch 요약 경유, 사용자명 미상)
내용: BAAI large/small, MiniLM 등 임베딩모델 여러 개, Qdrant/Chroma/Elasticsearch 등 벡터스토어 여러 개, 하이브리드서치까지 시도했으나 응답 정확도가 계속 나쁨. "Can anyone help me understand why the results are not accurate?"
상태: Closed as not planned

## run-llama/llama_index #13455 — "[Question]: How can I improve the accuracy of RAG."
URL: https://github.com/run-llama/llama_index/issues/13455
날짜: 2024-05-13 (⚠️오래됨)
작성자: Varshan2003
내용: "I've used Azure OpenAI for my RAG system, but I'm still not getting accurate results." 응답 없이 종결.
상태: Closed as not planned

## 종합 평가
이 5개 GitHub 이슈는 전부 12개월 초과("오래됨")이며, 대부분 "질문 후 답변 없이 종결"된 낮은 밀도의 이슈들이다. 이들은 §4-2-4 독립DP로 카운트하기보다 Reddit/HN에서 확인된 최신 클러스터의 **오래된 배경 증거**(같은 문제가 최소 2년 전부터 존재했다는 지속성 증거)로만 사용한다. GitHub Issues 채널 자체는 "반복되는 불만"을 찾기에는 각 이슈가 답변 없이 방치되는 경우가 많아 밀도가 낮았다 — Discussions 탭이나 최신(2025~2026) 이슈로 추가 스윕이 필요하나 이번 세션에서는 시간상 Reddit/HN 우선 확보로 커버리지를 채움.
