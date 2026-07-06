# Groundwork 사용 설명서

이 저장소에는 Claude Code 플러그인 **groundwork(v3.0.0)**가 설치되어 있습니다. 이 문서는 groundwork의 모든 명령어, 옵션, 내부 동작 방식을 빠짐없이 정리한 참고 문서입니다.

- 설치 방식: **이중 등록** — ① 이 컴퓨터 계정 전체(user 스코프, `claude`를 실행하는 어떤 폴더에서도 자동 사용 가능) ② 이 저장소 자체(**project 스코프**, `.claude/settings.json`에 커밋되어 있음 — 아래 "1-1" 참고)
- 설치 출처: 커뮤니티 마켓플레이스 `groundwork-marketplace` (`https://github.com/etr/groundwork-marketplace`, 저장소 `etr/groundwork`)
- 확인 명령: `claude plugin list` → `groundwork@groundwork-marketplace` 가 `✔ enabled`로 표시되면 정상 (project 스코프와 user 스코프 두 줄이 모두 떠도 정상입니다)

---

## 1-1. 🔁 다른 PC에서 이 저장소를 clone했을 때 — `setup-groundwork.sh` 실행 1번이면 끝

이 저장소에는 `.claude/settings.json`(project-scope groundwork 선언)과 **`setup-groundwork.sh`** 셋업 스크립트가 함께 커밋되어 있습니다.

```json
// .claude/settings.json (이 저장소에 커밋되어 있음)
{
  "enabledPlugins": { "groundwork@groundwork-marketplace": true },
  "extraKnownMarketplaces": {
    "groundwork-marketplace": {
      "source": { "source": "git", "url": "https://github.com/etr/groundwork-marketplace.git" }
    }
  }
}
```

**⚠️ 중요 — 오해하기 쉬운 부분**: `.claude/settings.json`을 커밋해두면 clone 시 자동으로 설치될 거라고 생각하기 쉽지만, **Claude Code CLI(터미널용 버전)는 아직 이 기능이 구현되어 있지 않습니다.** ("커밋된 설정을 보고 자동 설치"하는 기능은 데스크톱 앱/웹 앱에는 있지만 CLI에는 없습니다 — Anthropic 공식 이슈 트래커에서 확인: [Issue #23737](https://github.com/anthropics/claude-code/issues/23737), [Issue #45323](https://github.com/anthropics/claude-code/issues/45323), 둘 다 "구현 계획 없음"으로 종료.) 따라서 clone 후 **아래 스크립트를 최초 1회 반드시 실행**해야 확실하게 동작합니다.

**사용법** (다른 PC에서, Claude Code CLI가 이미 설치되어 있다고 가정):
```bash
git clone <이 저장소 URL>
cd <clone된 폴더>
./setup-groundwork.sh
```

스크립트가 하는 일:
1. `claude plugin marketplace add` — project scope로 마켓플레이스 등록 (이미 되어 있으면 그대로 통과, 재실행해도 안전)
2. `claude plugin install ... --scope project` — groundwork 플러그인 설치. 이때 groundwork 자체의 소스 선언이 GitHub 축약형이라 Claude Code가 기본적으로 **SSH**(`git@github.com:...`)로 clone을 시도하는데, 그 PC에 GitHub SSH 키가 없으면 `Permission denied (publickey)`로 실패할 수 있습니다. 이를 대비해 스크립트는 **이 설치 명령 실행에만 한시적으로 적용되는 환경변수**로 HTTPS 우회를 적용합니다 — 전역이든 로컬이든 **git 설정 파일은 어디에도 건드리지 않습니다.**
3. `claude plugin list` + `claude -p "/groundwork:groundwork-check"` — 설치 결과와 플러그인 정상 동작 여부를 그 자리에서 검증하고 출력합니다.

실행 후 마지막 줄에 `✅ 셋업 완료`가 뜨면 정상입니다. 그 다음부터는 `claude`를 실행하고 `/groundwork:design-product`부터 시작하면 됩니다.

**만약 스크립트 없이 수동으로 하고 싶다면** (전역 git 설정은 절대 건드리지 않고, 이 명령 실행 한 번에만 적용되는 환경변수로 우회):
```bash
claude plugin marketplace add https://github.com/etr/groundwork-marketplace --scope project
GIT_CONFIG_COUNT=1 \
GIT_CONFIG_KEY_0="url.https://github.com/.insteadof" \
GIT_CONFIG_VALUE_0="git@github.com:" \
claude plugin install groundwork@groundwork-marketplace --scope project
```

---

## 1. 요구 사항

| 항목 | 상태 |
|---|---|
| node | 필요 (설치됨, v20.20.2 확인) |
| python3 | 필요 (설치됨, v3.12.3 확인) |
| git | 필수 (설치됨, v2.43.0 확인) — worktree 기능을 핵심적으로 사용하므로 **이 폴더가 git 저장소여야 정상 동작**합니다 |
| gh (GitHub CLI) | 선택 — **현재 이 환경에는 설치되어 있지 않음**. `/groundwork:review-pr` 등 PR 관련 명령어는 gh 설치 전까지 작동하지 않습니다. 설치: https://cli.github.com/ |

---

## 2. 시작하는 법

```bash
cd <이 폴더>
claude
```

세션이 시작되면 SessionStart 훅이 자동으로 다음 안내를 띄웁니다:

```
Groundwork loaded.
Getting started: Run /groundwork:design-product to define your product requirements.
Note: GitHub CLI (gh) not found. PR-related commands won't work.
```

모든 명령어는 `/groundwork:명령어이름` 형태로 입력합니다. (예: `/groundwork:design-product`)

---

## 2-1. ⚠️ 자동완성 힌트에 명령어가 일부만 보이는 이유 (알려진 이슈, 기능에는 영향 없음)

터미널에서 `/ground`까지만 입력하면 자동완성 힌트에 **`/groundwork-help`만** 뜨고 나머지 명령어(`/groundwork:setup-repo`, `/groundwork:design-product` 등)는 안 보이는 현상이 있습니다. **이건 Claude Code 자체의 알려진 버그이고, 실제 명령어 동작에는 전혀 영향이 없습니다.**

**원인**: Claude Code 플러그인은 명령어를 두 가지 방식으로 등록할 수 있는데, groundwork는 전부 "스킬(skill)" 방식으로 만들어져 있습니다.
- `commands/` 방식으로 만든 명령어 → 자동완성에서 플러그인 이름이 정상적으로 붙어서 보임 (예: `/플러그인이름:명령어`)
- `skills/*/SKILL.md` 방식으로 만든 명령어(**groundwork는 40개 전부 이 방식**) → 자동완성 검색이 "플러그인 이름"이 아니라 **스킬 자체의 고유 이름만** 보고 매칭함

그래서 `/ground`를 입력하면:
- `setup-repo`, `design-product`, `debug`, `work-on` 등은 스킬 고유 이름 자체에 "ground"라는 글자가 없어서 자동완성에 안 뜸
- `groundwork-help`, `groundwork-check`는 스킬 고유 이름 자체가 우연히 "groundwork"로 시작해서 뜸

**하지만 실행 자체는 100% 정상입니다.** 자동완성 힌트가 안 보여도, 아래처럼 전체 명령어를 힌트 없이 그대로 타이핑해서 엔터를 치면 정확히 실행됩니다.

**사용 예시** (자동완성 힌트가 안 떠도 아래처럼 직접 입력하면 됩니다):
```
/groundwork:setup-repo
/groundwork:design-product
/groundwork:design-architecture
/groundwork:create-tasks
/groundwork:work-on-next-task
/groundwork:work-on 3
/groundwork:debug "로그인 후 세션이 5분 만에 끊기는 문제"
/groundwork:build-unplanned "다크모드 토글 버튼 추가"
```

**근거**: 이 문제는 Anthropic이 이미 알고 있는 버그입니다 — [Issue #50486](https://github.com/anthropics/claude-code/issues/50486)에 정확히 같은 현상(`commands/`는 네임스페이스가 붙는데 `skills/*/SKILL.md`는 안 붙음)이 보고되어 있고, **"not planned"로 종료(수정 계획 없음)**된 상태입니다. 관련 중복 이슈: [#25150](https://github.com/anthropics/claude-code/issues/25150), [#41421](https://github.com/anthropics/claude-code/issues/41421), [#22063](https://github.com/anthropics/claude-code/issues/22063), [#15882](https://github.com/anthropics/claude-code/issues/15882). 이슈에 언급된 유일한 우회법(스킬마다 `commands/` 래퍼 파일을 중복 생성)은 플러그인 캐시 파일을 직접 고쳐야 해서 업데이트 시 덮어써지고, `commands/` 포맷 자체도 deprecated라 권장하지 않습니다.

**정리**: 자동완성 힌트가 안 떠도 신경 쓰지 말고, 이 문서의 4절(전체 명령어 목록)이나 세션 안에서 `/groundwork:skills`, `/groundwork:groundwork-help`를 참고해서 원하는 명령어를 직접 타이핑하시면 됩니다.

---

비대화형(headless)으로 한 번만 실행하고 싶다면:
```bash
claude -p "/groundwork:groundwork-check"
```

---

## 3. 전체 구조 — 스킬 40개는 3종류로 나뉩니다

| 종류 | 개수 | 특징 |
|---|---|---|
| **사용자 직접 호출 명령어** | 27개 | `/groundwork:이름`으로 사람이 직접 타이핑 |
| **자동 발동 스킬** | 8개 | 사람이 안 불러도 상황에 맞으면 Claude가 알아서 사용 |
| **내부 전용(숨김) 스킬** | 5개 | 다른 스킬이 내부적으로만 쓰는 부품, 직접 호출 대상 아님 |

이 외에 **검증/리서치 전용 서브에이전트 18개**가 `validate`, `work-on` 같은 스킬 내부에서 자동으로 동원됩니다 (7절 참고).

---

## 4. 사용자 직접 호출 명령어 27개 (카테고리별 전체 목록)

### 📋 기획/설계 (Spec-Driven Development)

| 명령어 | 설명 |
|---|---|
| `/groundwork:design-product` | 새 기능의 PRD(제품요구사항문서)를 EARS 형식으로 작성/갱신 |
| `/groundwork:design-architecture` | PRD를 기술 설계(아키텍처)로 변환 — 시스템 아키텍처를 설계하거나 아키텍처 결정을 내릴 때, PRD를 기술 설계로 옮길 때 사용 |
| `/groundwork:ux-design` | 디자인 시스템 기초(브랜드, UX 패턴 등) 확립 |
| `/groundwork:create-tasks` | 아키텍처를 실제 구현 가능한 작업 목록으로 생성 |
| `/groundwork:split-specs` | 스펙 문서가 너무 커지면 단일 파일 → 디렉토리 형식으로 변환 |
| `/groundwork:split-architecture` | 아키텍처 문서가 너무 커지면 단일 파일 → 디렉토리 형식으로 변환 |

### 🔨 작업 실행 (Task Execution)

| 명령어 | 설명 |
|---|---|
| `/groundwork:work-on [N]` | **핵심 명령어.** "N번 작업 실행", "TASK-NNN 구현" 등의 요청 시 사용 — worktree 격리, TDD 구현, 검증, 병합까지 전 과정 오케스트레이션 |
| `/groundwork:work-on-next-task` | PRD·아키텍처·작업목록 전체 컨텍스트를 갖고 다음 미완료 작업을 자동 선택해 실행 |
| `/groundwork:plan-task [N 또는 설명]` | 컨텍스트 로드 → (필요 시) 요구사항 명확화 → Plan 에이전트 실행 → 계획을 `.groundwork-plans/`에 저장. **구현은 하지 않고 계획만** |
| `/groundwork:implement-task [N 또는 계획경로]` | 이미 계획된 작업/기능을 task-executor 에이전트에게 넘겨 worktree 격리 TDD 구현 실행 |
| `/groundwork:just-do-it` | 남은 작업 전부를 순서대로 실행 |
| `/groundwork:just-do-it-swarming [--parallel]` | 남은 작업 전부를 격리된 에이전트 팀으로 실행 (병렬 가능) |
| `/groundwork:build-unplanned "설명"` | 정식 작업 목록 없이 즉석 기능 하나를 worktree+TDD로 빌드 |

### 🔄 문서-코드 동기화 (Sync & Alignment)

| 명령어 | 설명 |
|---|---|
| `/groundwork:source-product-specs-from-code` | 실제 코드를 근거로 PRD 문서를 역갱신 |
| `/groundwork:source-architecture-from-code` | 실제 코드를 근거로 아키텍처 문서를 역갱신 |
| `/groundwork:source-ux-design-from-code` | 실제 코드를 근거로 디자인 시스템 문서를 역갱신 |
| `/groundwork:check-specs-alignment` | 코드와 스펙 간 정합성 전체 감사 |

### 🐛 디버깅/설계 탐색 (Debugging & Design Exploration)

| 명령어 | 설명 |
|---|---|
| `/groundwork:debug "설명"` | 버그·예상치 못한 동작·테스트 실패 조사 시 사용 — 수정 전에 체계적 근본원인 분석을 강제 |
| `/groundwork:swarm-debug "설명"` | 원인 후보가 여럿일 때 여러 AI를 동시 투입해 병렬로 가설 조사 및 상호 반박 |
| `/groundwork:swarm-design-architecture` | 기술 선택을 여러 "옹호 에이전트"가 각자 다른 안을 대변하며 적대적으로 비교 |

### 👀 리뷰/배포 (Review & Ship)

| 명령어 | 설명 |
|---|---|
| `/groundwork:review-pr [PR번호 또는 URL]` | 다중 에이전트 PR 리뷰. **⚠️ 이 환경에서는 gh CLI 미설치로 작동 안 함** |
| `/groundwork:ship` | 관측성(observability) 계측 + 단계적 배포(staged rollout) + 최종 go/no-go 게이트 |

### ⚙️ 플러그인 관리 (Plugin Management)

| 명령어 | 설명 |
|---|---|
| `/groundwork:setup-repo` | 저장소를 groundwork용으로 구성 — 단일 프로젝트/모노레포 구조를 감지해 필요 시 `.groundwork.yml` 생성. **가장 먼저 한 번 실행 권장** |
| `/groundwork:select-project` | 모노레포에서 프로젝트 전환 — `.groundwork.yml`에서 프로젝트 목록을 읽어 활성 프로젝트를 설정 |
| `/groundwork:groundwork-check` | 플러그인 헬스체크(자체 진단) |
| `/groundwork:groundwork-help` | 이 문서에 정리된 도움말을 그대로 출력 |
| `/groundwork:skills` | 전체 스킬 목록 조회 |

---

## 5. 자동 발동 스킬 8개 (사람이 안 불러도 상황 맞으면 자동 사용)

| 스킬 | 언제 자동으로 발동하나 |
|---|---|
| `design-it-twice` | 되돌리기 어려운 모듈/서비스 경계/공개 API를 확정하기 전 — 2~3개의 다른 인터페이스 설계안을 만들어 깊이·지역성·이음매(seam) 기준으로 비교 후 추천 |
| `domain-modeling` | 프로젝트에 합의된 공통 용어가 없을 때 — 순수 도메인 용어집을 만들고 유지해 에이전트들이 같은 언어를 쓰게 함 |
| `doubt-driven-development` | 되돌리기 어렵거나 위험도가 높은 변경(스키마/데이터 마이그레이션, 인증, 결제, 공개 API, 파괴적 작업, 동시성) 전 — 선택한 접근법을 커밋하기 **전에** 적대적으로 반박 |
| `handoff` | 세션을 끝내거나 다른 에이전트에게 작업을 넘길 때 — 원본 자료를 복사하지 않고 맥락·상태·다음 목표를 압축한 인수인계 문서 생성 |
| `instrument-observability` | 변경사항에 구조화된 로깅, RED 지표, 트레이스 스팬, 증상 기반 알림을 계측 — 사고가 터진 뒤가 아니라 **만드는 도중에** 적용 |
| `staged-rollout` | 사용자에게 노출되는 변경을 배포하기 전 — 피처 플래그 뒤에서 단계적으로 굴리고, 모니터링 기간과 롤백 계획을 문서화 |
| `vertical-slice` | 여러 레이어에 걸친 큰 기능을 만들 때 — 레이어별로 통째로 만들지 않고, 얇고 끝에서 끝까지 연결되며 독립적으로 배포 가능한 조각 단위로 구조화 |
| `validate` | 구현이 끝났을 때 — 모든 검증 에이전트가 승인할 때까지 자동으로 수정-재시도를 반복하는 다중 에이전트 검증 실행 |

---

## 6. 내부 전용(숨김) 스킬 5개 — 직접 호출하지 않아도 됨

다른 스킬들이 내부적으로 사용하는 빌딩 블록입니다. 존재만 알아두면 됩니다.

| 스킬 | 역할 |
|---|---|
| `test-driven-development` | 기능/버그수정 구현 전, 구현 코드보다 먼저 테스트를 작성하도록 강제 |
| `understanding-feature-requests` | 기능 요청을 명확히 하거나 요구사항을 모으거나, 제안된 변경사항 간 모순을 체크할 때 사용 |
| `use-git-worktree` | 현재 작업공간과 분리가 필요한 기능 작업 시작 시 — 스마트한 디렉토리 선택과 안전성 검증을 거쳐 격리된 git worktree 생성 |
| `using-groundwork` | **모든 대화 시작 시 사용** — 어떤 응답(명확화 질문 포함)을 하기 전에도 반드시 Skill 도구 호출을 거치도록, 스킬을 찾고 쓰는 방법을 확립 |
| `task-validation-loop` | 작업 목록이 완성됐을 때 — 작업들이 PRD를 커버하는지, 아키텍처를 따르는지, 디자인 시스템을 지키는지 다중 에이전트로 검증 |

---

## 7. 내부 검증/리서치 서브에이전트 (validate, work-on 등이 자동 호출)

`validate`나 `work-on` 같은 스킬을 실행하면, 내부적으로 아래 전문 에이전트들이 자동으로 동원됩니다. 사람이 직접 부를 일은 없지만, "왜 이렇게 여러 번 검토를 거치지?"를 이해하는 데 참고하세요.

| 에이전트 | 역할 |
|---|---|
| `architecture-alignment-checker` | 구현이 아키텍처 결정·컴포넌트 책임·기술 선택과 일치하는지 검증 (구현 후 사용) |
| `architecture-task-alignment-checker` | 작업 목록이 아키텍처 결정을 따르는지 검증 — 올바른 컴포넌트/기술/패턴을 참조하는지 확인 |
| `cloud-infrastructure-reviewer` | 클라우드 인프라 코드(Terraform, CloudFormation, CDK, Bicep, ARM, Pulumi, Kubernetes, Dockerfile)를 Well-Architected 및 클라우드 제공자별 베스트 프랙티스로 검토 |
| `code-quality-reviewer` | 코드 품질·가독성·우아함·테스트 커버리지 검토 |
| `code-simplifier` | 기능은 그대로 유지하며 최근 수정된 코드를 명확성·일관성·유지보수성 관점에서 단순화 |
| `conventions-reviewer` | CLAUDE.md에 문서화된 프로젝트 고유 컨벤션 위반 여부 검토 |
| `design-consistency-checker` | 디자인 시스템 준수 여부(토큰, 접근성, 패턴 일관성) 검증 |
| `design-task-alignment-checker` | UI/프론트엔드 작업이 디자인 시스템 가이드라인(디자인 토큰, 접근성, UX 패턴)을 따르는지 검증 |
| `housekeeper` | 뒷정리 작업이 제대로 됐는지 검토 — 작업 상태 완료 표시, 액션아이템 체크, 스펙/아키텍처 문서 갱신 여부 |
| `performance-reviewer` | 알고리즘 복잡도, 메모리 관리, I/O 비효율, 리소스 관리 등 성능 이슈 검토 |
| `prd-architecture-checker` | 아키텍처 제안이 PRD 요구사항을 충족하는지 검증 — 구현 전에 모든 기능요구사항·비기능요구사항이 아키텍처적으로 커버됐는지 확인 |
| `prd-task-alignment-checker` | 작업 목록이 PRD 요구사항을 전부 커버하는지 검증 — 모든 EARS 요구사항이 최소 1개 작업으로 다뤄지는지 확인 |
| `researcher` | 아키텍처 결정이나 작업 계획 **전에** 기술/프레임워크/패턴을 리서치 — 공식 문서, 생태계 권장사항, 흔한 함정 수집 |
| `security-reviewer` | OWASP Top 10, 입력값 검증, 인증 이슈, 민감정보 처리 등 보안 취약점 검토 |
| `spec-alignment-checker` | 구현이 작업 정의·제품 스펙·EARS 요구사항과 일치하는지 검증 |
| `task-executor` | worktree 격리와 TDD를 따라 실제 작업 구현을 실행 |
| `test-quality-reviewer` | 테스트의 구조적 정확성, 커버리지 완전성, 중복 여부, 테스트 베스트 프랙티스 준수 검토 |
| `validation-fixer` | 검토 에이전트들이 찾은 문제를 수정 — 동작 관련 수정은 TDD로, 단순 스타일 수정은 직접 적용, 어떤 파일을 건드렸고 어떤 발견사항을 해결했는지 보고 |

---

## 8. 표준 워크플로우 (groundwork 자체 권장 순서)

```
/groundwork:setup-repo               # 최초 1회: 저장소 인식/설정
/groundwork:design-product           # 1단계: 요구사항을 PRD로 정리
/groundwork:design-architecture      # 2단계: 기술적으로 어떻게 만들지 설계
/groundwork:create-tasks             # 3단계: 작은 작업 목록으로 쪼개기
/groundwork:work-on-next-task        # 4단계: 하나씩 구현·검증·병합 (작업이 없어질 때까지 반복)
/groundwork:groundwork-check         # 수시로: 플러그인 상태 점검
```

빠르게 기능 하나만 추가하고 싶을 땐 위 절차 전체 대신:
```
/groundwork:build-unplanned "원하는 기능을 자연어로 설명"
```
— PRD/아키텍처 정식 문서화는 생략하지만, worktree 격리와 TDD는 그대로 적용됩니다.

---

## 9. 모델 선택(비용) 안내

groundwork는 스킬별로 권장 모델 등급이 다릅니다. 값비싼 모델을 아무 데나 쓰지 않도록 참고하세요.

- **Opus(1M 컨텍스트) 권장**: `design-product`, `design-architecture`, `ux-design`, `create-tasks`, `debug`, `swarm-debug`, `swarm-design-architecture`, `design-it-twice`, `doubt-driven-development` — 깊은 추론이 필요한 기획/설계/디버깅 단계
- **Sonnet 이상**: 대부분의 구현/검증/동기화 스킬
- **아무 모델이나 가능**: 순수 유틸리티 스킬(`setup-repo`, `select-project`, `handoff`, `skills`, `groundwork-help`, `groundwork-check`)

## 10. 스킬별 토큰 비용 (설치 시점 실측, `claude plugin details groundwork@groundwork-marketplace` 기준)

플러그인 전체의 "always-on" 기본 비용은 세션마다 **약 2,164 토큰**이 항상 추가됩니다. 각 스킬은 평소엔 적은 비용(always-on)만 쓰다가, 실제로 호출될 때(on-invoke)만 아래 비용이 추가됩니다.

| 스킬 | always-on | on-invoke |
|---|---|---|
| ux-design | ~40 | ~15.6k |
| debug | ~70 | ~9.5k |
| validate | ~50 | ~8k |
| swarm-design-architecture | ~60 | ~7k |
| just-do-it | ~40 | ~7k |
| create-tasks | ~40 | ~6.7k |
| review-pr | ~60 | ~6.3k |
| design-product | ~40 | ~6.2k |
| test-driven-development | ~50 | ~6k |
| just-do-it-swarming | ~60 | ~5.5k |
| design-architecture | ~60 | ~5.7k |
| swarm-debug | ~40 | ~4.9k |
| work-on | ~50 | ~4.8k |
| source-ux-design-from-code | ~50 | ~4.4k |
| source-architecture-from-code | ~50 | ~3.4k |
| check-specs-alignment | ~40 | ~3.4k |
| build-unplanned | ~50 | ~3.2k |
| task-validation-loop | ~60 | ~3.2k |
| source-product-specs-from-code | ~50 | ~4k |
| plan-task | ~50 | ~4k |
| implement-task | ~40 | ~2.8k |
| split-architecture | ~60 | ~2.5k |
| work-on-next-task | ~50 | ~2.4k |
| use-git-worktree | ~70 | ~2.2k |
| doubt-driven-development | ~90 | ~1.9k |
| split-specs | ~50 | ~1.9k |
| domain-modeling | ~60 | ~1.8k |
| vertical-slice | ~70 | ~1.7k |
| design-it-twice | ~70 | ~1.6k |
| handoff | ~70 | ~1.5k |
| staged-rollout | ~70 | ~1.5k |
| groundwork-help | ~40 | ~1.4k |
| instrument-observability | ~70 | ~1.3k |
| ship | ~60 | ~1.3k |
| understanding-feature-requests | ~60 | ~1.2k |
| setup-repo | ~60 | ~1k |
| skills | ~30 | ~910 |
| using-groundwork | ~70 | ~2.8k |
| select-project | ~60 | ~570 |
| groundwork-check | ~40 | ~450 |

(토큰 수치는 추정치이며 실제 사용량과 다를 수 있습니다.)

---

## 11. 이 저장소에 설치/생성된 파일

- **`setup-groundwork.sh`** — 다른 PC에서 clone 후 최초 1회 실행하는 셋업 스크립트 (1-1절 참고)
- `.gitignore` — `setup-repo` 실행 시 자동 생성, `.groundwork-plans/`(계획 파일 저장 위치)를 git 추적에서 제외
- `.groundwork.yml` — **모노레포에서만 생성됩니다.** 단일 프로젝트 구조로 감지되면 생성되지 않는 것이 정상입니다.
- `.groundwork-plans/` — `plan-task` 등이 만든 계획 문서가 저장되는 폴더 (git에는 안 올라감)
- 훅 4개(플러그인 자체에 내장, 이 저장소에 파일로 보이지는 않음): `SessionStart`(세션 시작 시 프로젝트 상태 파악, 하루 1회 업데이트 체크), `PreCompact`(대화 압축 직전 중요 정보 보존), `PostToolUse`(git commit 시점에 커밋이 스펙/작업정의와 일치하는지 검증), `SubagentStop`(서브에이전트 결과물 형식 검증)

---

## 12. 알려진 이슈

- **gh(GitHub CLI) 미설치**: `/groundwork:review-pr` 등 GitHub 연동 명령어가 작동하지 않습니다. https://cli.github.com/ 에서 설치 후 사용 가능합니다.
- **플러그인 자체의 사소한 설정 오류(upstream, 우리 프로젝트와 무관)**: `groundwork-check` 실행 시 "0 errors, 1 warning"이 뜨는데, 그 경고는 플러그인 번들 내부 `hooks/hooks.json`의 `PostToolUse` 매처가 `"Skill"`이라는 인식되지 않는 값으로 설정되어 있다는 내용입니다. 이 파일은 `~/.claude/plugins/cache/...` 아래 있는 plugin 자체 코드이며, 다음 groundwork 업데이트에서 해결될 사안이라 이 프로젝트에서 직접 수정하지 않았습니다.
- **`.claude/settings.json`만 커밋해서는 clone 시 자동 설치가 안 됨**: Claude Code CLI에는 아직 "커밋된 설정 기반 자동 설치" 기능이 없습니다 ([Issue #23737](https://github.com/anthropics/claude-code/issues/23737), [Issue #45323](https://github.com/anthropics/claude-code/issues/45323), 둘 다 "not planned"). 그래서 `setup-groundwork.sh`가 함께 필요합니다 (1-1절).

---

## 13. 문제 생겼을 때 확인하는 순서

1. `claude plugin list` — groundwork가 `✔ enabled` 상태인지 확인
2. `claude plugin details groundwork@groundwork-marketplace` — 구성 요소(스킬/훅) 목록과 토큰 비용 확인
3. `/groundwork:groundwork-check` — 플러그인 자체 헬스체크 실행
4. `/groundwork:groundwork-help` — 이 문서와 동일한 도움말을 세션 안에서 바로 확인
5. 새 PC에서 처음 셋업하는 경우 `./setup-groundwork.sh`를 다시 실행해도 안전합니다 (idempotent)
