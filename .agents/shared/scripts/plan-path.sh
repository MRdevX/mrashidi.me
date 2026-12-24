#!/usr/bin/env bash
# Where a ticket's plan lives: one file per ticket, outside every worktree, also when the ticket spans repos.
# Usage: plan-path.sh ABC-123 [dir, default .]
# The first match wins:
#   1. PLAN_ROOT is set: $PLAN_ROOT/<KEY>.md, one plans folder for every repo of a workspace
#   2. dir is inside a git repo: the MAIN checkout's docs/plans/<KEY>.md (gitignored), shared by its worktrees
#   3. dir is a workspace folder (no repo itself, git repos as direct children): <dir>/docs/plans/<KEY>.md
# A plan for the key that already exists in another of these places (the repo, the workspace folder, a
# sibling repo's docs/plans/) is printed instead, with a note on stderr: a ticket never gets a second plan.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/git.sh"
key=${1:?usage: plan-path.sh KEY [dir]}
dir=$(cd "${2:-.}" && pwd -P)
repos_in() { local d; for d in "$1"/*/; do [[ -e ${d}.git ]] && echo "${d%/}"; done; return 0; }

if main=$(main_root "$dir" 2>/dev/null); then
  workspace=$(dirname "$main"); own=$main/docs/plans
else
  workspace=$dir; own=$dir/docs/plans
  [[ -n ${PLAN_ROOT:-} || -n $(repos_in "$dir") ]] || {
    echo "plan-path.sh: $dir is not in a git repo and holds none; run it in a repo or its workspace folder, or set PLAN_ROOT" >&2; exit 1; }
fi

target=$own
if [[ -n ${PLAN_ROOT:-} ]]; then mkdir -p "$PLAN_ROOT"; target=$(cd "$PLAN_ROOT" && pwd -P); fi

if [[ ! -e $target/$key.md ]]; then
  while IFS= read -r plans; do
    [[ -e $plans/$key.md ]] || continue
    echo "plan-path.sh: $key already has a plan, using it instead of $target/$key.md" >&2
    echo "$plans/$key.md"; exit 0
  done < <(printf '%s\n' "$own" "$workspace/docs/plans"; repos_in "$workspace" | sed 's|$|/docs/plans|')
fi
mkdir -p "$target"
echo "$target/$key.md"
