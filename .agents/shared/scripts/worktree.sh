#!/usr/bin/env bash
# Ticket worktrees. Local only: never pushes, never touches tracked files.
#   worktree.sh new <repo> <branch>    .claude/worktrees/<name> from origin/<default>, plus repo setup
#   worktree.sh done <worktree-path>   move its docs/plans to the main checkout, then remove it
#   worktree.sh list <repo>            every worktree: branch, state, plan files
# <repo> is a folder under $WORKTREE_ROOT (default: the parent of the current repo), per the Worktrees
# Project fact. Setup after `new`: the repo's executable .agents/worktree-setup.sh (or
# .claude/worktree-setup.sh, untracked is fine), run inside the new worktree; none means no setup.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/git.sh"
. "$(dirname "${BASH_SOURCE[0]}")/lib/usage.sh"
if [[ -n ${WORKTREE_ROOT:-} ]]; then root_parent=$WORKTREE_ROOT
elif root=$(main_root 2>/dev/null); then root_parent=$(dirname "$root")
else root_parent=$PWD; fi
die() { echo "worktree.sh: $*" >&2; exit 1; }
# PR state per branch, one API call per repo: "<branch>\t<STATE>" lines
pr_states() { gh pr list --repo "$(repo_slug "$1")" \
  --author @me --state all --limit 300 --json headRefName,state -q '.[] | "\(.headRefName)\t\(.state)"' 2>/dev/null || true; }
quiet() {
  local output; output=$("$@" 2>&1) || { tail -40 <<<"$output"; die "setup failed: $*"; }; }

case ${1:-} in
new)
  repo=$root_parent/${2:?repo}; branch=${3:?branch}; wt=$repo/.claude/worktrees/${branch##*/}
  [[ -d $repo/.git ]] || die "no repo at $repo"
  def=$(default_branch "$repo")
  git -C "$repo" fetch -q origin "$def"
  git -C "$repo" worktree add -q "$wt" -b "$branch" "origin/$def"
  cd "$wt"
  for setup in "$repo/.agents/worktree-setup.sh" "$repo/.claude/worktree-setup.sh"; do
    [[ -x $setup ]] && { quiet "$setup"; break; }
  done
  echo "$wt" ;;

done)
  wt=$(cd "${2:?worktree path}" && pwd -P); main=$(main_root "$wt"); branch=$(git -C "$wt" branch --show-current)
  [[ $wt != "$main" ]] || die "$wt is the main checkout"
  [[ -z $(git -C "$wt" status --porcelain) ]] || die "uncommitted changes in $wt"
  if [[ $(git -C "$wt" rev-list --count HEAD --not --remotes) != 0 ]]; then
    grep -qxF "$branch"$'\t'MERGED <<<"$(pr_states "$main")" || die "$branch has commits that are on no remote and no merged PR"
  fi
  if [[ -d $wt/docs/plans ]]; then
    conflicts=$(cd "$wt/docs/plans" && find . -type f | while read -r f; do
      [[ -e $main/docs/plans/$f ]] && ! cmp -s "$f" "$main/docs/plans/$f" && echo "$f"; done || true)
    [[ -z $conflicts ]] || die "plan files differ from $main/docs/plans, merge by hand:"$'\n'"$conflicts"
    mkdir -p "$main/docs/plans" && { cp -Rn "$wt/docs/plans/." "$main/docs/plans/" || true; } # macOS cp -n exits 1 on skipped (identical) files
  fi
  git -C "$main" worktree remove "$wt"
  echo "removed $wt (branch $branch kept)" ;;

list)
  repo=$(cd "$root_parent/${2:?repo}" && pwd -P); def=$(default_branch "$repo"); prs=$(pr_states "$repo")
  printf '%-52s %-44s %-10s %s\n' WORKTREE BRANCH STATE PLANS
  git -C "$repo" worktree list --porcelain | sed -n 's/^worktree //p' | while IFS= read -r wt; do
    [[ $wt == "$repo" ]] && continue
    # folder already deleted: `git worktree prune` clears the entry
    [[ -d $wt ]] || { printf '%-52s %-44s %-10s %s\n' "${wt##*/}" "-" gone 0; continue; }
    branch=$(git -C "$wt" branch --show-current); pr=$(awk -F'\t' -v b="$branch" '$1 == b { print $2; exit }' <<<"$prs")
    if [[ -n $(git -C "$wt" status --porcelain) ]]; then state=dirty
    elif [[ $pr == MERGED ]]; then state=merged
    elif [[ $(git -C "$wt" rev-list --count "origin/$def..HEAD") == 0 ]]; then state=empty
    elif [[ $(git -C "$wt" rev-list --count HEAD --not --remotes) != 0 ]]; then state=unpushed
    else state=${pr:-pushed}; fi
    plans=$( [[ -d $wt/docs/plans ]] && find "$wt/docs/plans" -type f | wc -l | tr -d ' ' || echo 0)
    printf '%-52s %-44s %-10s %s\n' "${wt#"$repo"/.claude/worktrees/}" "${branch:-(detached)}" "$state" "$plans"
  done ;;

*) usage; exit 2 ;;
esac
