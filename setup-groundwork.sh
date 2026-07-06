#!/usr/bin/env bash
# groundwork 플러그인을 이 저장소(project scope)에 확실하게 설치/검증하는 셋업 스크립트.
# 배경: Claude Code CLI는 아직 "커밋된 .claude/settings.json을 보고 자동 설치"하는
# 기능이 구현되어 있지 않습니다 (anthropics/claude-code#23737, #45323 — 데스크톱/웹 앱에는
# 있으나 CLI에는 없음, 둘 다 "not planned"로 종료). 그래서 이 스크립트를 최초 1회 실행해야
# 확실하게 동작합니다. 이미 설치되어 있어도 안전하게 재실행 가능합니다(idempotent).
set -euo pipefail

MARKETPLACE_URL="https://github.com/etr/groundwork-marketplace"
PLUGIN="groundwork@groundwork-marketplace"

if ! command -v claude >/dev/null 2>&1; then
  echo "오류: 'claude' 명령을 찾을 수 없습니다. 먼저 Claude Code를 설치하세요: https://claude.com/claude-code" >&2
  exit 1
fi

echo "[1/3] 마켓플레이스 등록 (project scope) — 이미 있으면 그대로 통과"
claude plugin marketplace add "$MARKETPLACE_URL" --scope project

echo ""
echo "[2/3] groundwork 플러그인 설치 (project scope)"
echo "      참고: groundwork 자체의 소스 선언이 GitHub 축약형이라 Claude Code가 기본적으로"
echo "      SSH(git@github.com:...)로 clone을 시도합니다. 이 컴퓨터에 GitHub SSH 키가 없어도"
echo "      실패하지 않도록, 아래에서만 한시적으로(전역/로컬 git 설정은 전혀 건드리지 않음)"
echo "      HTTPS로 우회하는 환경변수를 이 명령 실행에만 적용합니다."
GIT_CONFIG_COUNT=1 \
GIT_CONFIG_KEY_0="url.https://github.com/.insteadof" \
GIT_CONFIG_VALUE_0="git@github.com:" \
claude plugin install "$PLUGIN" --scope project

echo ""
echo "[3/3] 설치 검증"
claude plugin list
echo ""
echo "groundwork 헬스체크 실행 중 (몇 초~1분 정도 걸릴 수 있습니다)..."
claude -p "/groundwork:groundwork-check"

echo ""
echo "✅ 셋업 완료. 이제 'claude'를 실행하고 /groundwork:design-product 부터 시작하세요."
echo "   전체 명령어 목록은 GROUNDWORK-README.md를 참고하세요."
