#!/usr/bin/env bash
# Project facts lookups the scripts share. Source it after lib/git.sh: . "$(dirname "${BASH_SOURCE[0]}")/lib/facts.sh"

# fact_files [dir]: AGENTS.md, CLAUDE.md and CLAUDE.local.md of the main checkout of dir (default .), then of its
# parent folder, the ones that exist, one per line.
fact_files() {
  local root dir name
  root=$(main_root "${1:-.}" 2>/dev/null || pwd)
  for dir in "$root" "$(dirname "$root")"; do
    for name in AGENTS.md CLAUDE.md CLAUDE.local.md; do
      if [ -f "$dir/$name" ]; then echo "$dir/$name"; fi
    done
  done
}

# fact_rows <name> <file>...: the table rows of the fact <name>, bold or not, in file order.
fact_rows() {
  local name=$1
  shift
  [ $# -gt 0 ] || return 0
  grep -hE "^\|[[:space:]]*(\*\*)?$name(\*\*)?[[:space:]]*\|" "$@" 2>/dev/null || true
}

# service_map_path [dir]: the file the first Service map fact names, resolved against the file it is in.
service_map_path() {
  local file value
  while IFS= read -r file; do
    value=$(fact_rows 'Service map' "$file" | head -1 | grep -oE '`[^`]+\.md`' | head -1 | tr -d '`') || true
    [ -n "$value" ] || continue
    case $value in
      \~/*) echo "$HOME/${value#\~/}" ;;
      /*) echo "$value" ;;
      *) echo "$(dirname "$file")/$value" ;;
    esac
    return 0
  done < <(fact_files "${1:-.}")
  return 1
}
