#!/usr/bin/env bash
# Where a ticket's plan lives: always the MAIN checkout's docs/plans/ (gitignored), so every
# worktree of the repo reads and writes the same file and removing a worktree loses nothing.
# Usage: plan-path.sh ABC-123 [dir inside the repo, default .]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/git.sh"
key=${1:?usage: plan-path.sh KEY [repo-dir]}
main=$(main_root "${2:-.}")
mkdir -p "$main/docs/plans"
echo "$main/docs/plans/$key.md"
