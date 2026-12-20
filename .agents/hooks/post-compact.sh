#!/usr/bin/env bash
# SessionStart (compact): after a compaction, print the branch, ticket, gate, commits and uncommitted changes.
# Fails open: prints nothing outside a git branch.
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

branch=$(git branch --show-current 2>/dev/null)
[ -n "$branch" ] || exit 0

ticket=$(grep -oE '([A-Z]+-[0-9]+|gh-[0-9]+)' <<<"$branch" | head -1)
if [ -z "$ticket" ]; then
  ticket=$(grep -oE '/[a-z]+-[0-9]+' <<<"$branch" | head -1 | tr -d / | tr '[:lower:]' '[:upper:]')
fi
# The Gate fact, looked up like fact_files and fact_rows in shared/scripts/lib/facts.sh (not sourced: hooks land in
# another folder): the main checkout, where an untracked CLAUDE.local.md lives, then its parent folder.
main=$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)
main=${main%/.git}
main=${main:-$PWD}
gate=""
for dir in "$main" "$(dirname "$main")"; do
  for name in AGENTS.md CLAUDE.md CLAUDE.local.md; do
    [ -n "$gate" ] || gate=$(grep -m1 -hE '^\|[[:space:]]*(\*\*)?Gate(\*\*)?[[:space:]]*\|' "$dir/$name" 2>/dev/null | cut -d'|' -f3 | sed -E 's/^[[:space:]]+|[[:space:]]+$//g')
  done
done

echo "Context restored after compaction:"
echo "- Branch: $branch"
[ -n "$ticket" ] && echo "- Ticket: $ticket"
[ -n "$gate" ] && echo "- Gate: $gate"
base=$(git symbolic-ref --short -q refs/remotes/origin/HEAD)
for ref in origin/main origin/master; do
  [ -n "$base" ] || base=$(git rev-parse --verify -q "$ref" >/dev/null && echo "$ref")
done
if [ -n "$base" ]; then
  echo "- Commits on this branch:"
  git log --oneline "$base"..HEAD 2>/dev/null | head -15 | sed 's/^/    /'
fi
changes=$(git status --short 2>/dev/null | head -30)
if [ -n "$changes" ]; then
  echo "- Uncommitted changes:"
  sed 's/^/    /' <<<"$changes"
fi
exit 0
