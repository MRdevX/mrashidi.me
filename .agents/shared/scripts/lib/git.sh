#!/usr/bin/env bash
# Git lookups the scripts share. Source it: . "$(dirname "${BASH_SOURCE[0]}")/lib/git.sh"

# main_root [dir]: the main checkout of the repo that dir (default .) belongs to, also from a worktree.
main_root() {
  local common
  common=$(git -C "${1:-.}" rev-parse --path-format=absolute --git-common-dir) || return
  echo "${common%/.git}"
}

# default_branch <dir>: the branch origin/HEAD points to, without `origin/`.
default_branch() { git -C "$1" symbolic-ref --short refs/remotes/origin/HEAD | sed 's|^origin/||'; }

# default_owner: the GitHub owner of the current repo.
default_owner() { gh repo view --json owner -q .owner.login; }

# repo_slug [dir]: owner/name of the GitHub repo of dir (default .).
repo_slug() { (cd "${1:-.}" && gh repo view --json nameWithOwner -q .nameWithOwner); }
