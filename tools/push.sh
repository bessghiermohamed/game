#!/usr/bin/env bash
# Pushes main to https://github.com/<owner>/game.git.
# Priority: GH_TOKEN env var -> GITHUB_TOKEN env var -> linked GitHub OAuth token (never printed).
# Usage: GH_TOKEN=<token> bash tools/push.sh [owner]
set -euo pipefail
OWNER="${1:-bessghiermohamed}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

TOKEN="${GH_TOKEN:-${GITHUB_TOKEN:-}}"
if [ -z "$TOKEN" ] && [ -f /root/.codebuddy/skills/github-connector/scripts/get_token.sh ]; then
  source /root/.codebuddy/skills/github-connector/scripts/get_token.sh github >/dev/null 2>&1 || true
  TOKEN="${GITHUB_TOKEN:-}"
fi

if [ -z "$TOKEN" ]; then
  echo "No GitHub token found. Pass GH_TOKEN=<token> or link GitHub in Connectors." >&2
  exit 1
fi

cd "$ROOT"
git remote set-url origin "https://github.com/${OWNER}/game.git"
GIT_TERMINAL_PROMPT=0 git -c credential.helper= push "https://x-access-token:${TOKEN}@github.com/${OWNER}/game.git" main "$@"
echo "Pushed to https://github.com/${OWNER}/game"
