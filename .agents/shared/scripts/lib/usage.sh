#!/usr/bin/env bash
# Help and constants the scripts share. Source it: . "$(dirname "${BASH_SOURCE[0]}")/lib/usage.sh"

# usage: prints the calling script's header, from line 2 to the first blank `#` line or the code, on stderr.
usage() { awk 'NR > 1 && (!/^#/ || /^#$/) { exit } NR > 1' "$0" >&2; }

# Lockfiles a package audit reads; diff-facts.sh counts a change to one as supply-chain surface.
export LOCKFILES='(^|/)(yarn\.lock|pnpm-lock\.yaml|package-lock\.json|uv\.lock|poetry\.lock|requirements[^/]*\.txt|go\.sum|Cargo\.lock|Gemfile\.lock)$'
