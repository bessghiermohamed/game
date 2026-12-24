#!/usr/bin/env bash
# Pushes main to https://github.com/<owner>/game.git using the linked GitHub OAuth token.
# Usage: bash tools/push.sh [owner]
set -euo pipefail
OWNER="${1:-bessghiermohamed}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [ -z "${GITHUB_TOKEN:-}" ]; then
  source /root/.codebuddy/skills/github-connector/scripts/get_token.sh github
fi

cd "$ROOT"
git remote set-url origin "https://github.com/${OWNER}/game.git"
GIT_TERMINAL_PROMPT=0 git push "https://oauth2:${GITHUB_TOKEN}@github.com/${OWNER}/game.git" main
echo "Pushed to https://github.com/${OWNER}/game"
