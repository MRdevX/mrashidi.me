#!/usr/bin/env bash
# Where to look for one service: prints its row of the project's service map, plus the rows of the
# map's key tables (log sources, error trackers) that the row names.
# Usage: facts-route.sh <service-name | path/in/the/repo> [map.md]
#
# The map is a Markdown file with one table whose first column is "Service" and, optionally, tables
# whose first column is "Key". It is found, in order: the second argument, $SERVICE_MAP, the
# "Service map" Project fact in AGENTS.md / CLAUDE.md / CLAUDE.local.md of the repo's main checkout
# or of its parent folder.
# Exit 0: row printed. 1: the map has no row for it (say so, never guess a source). 2: no map.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/git.sh"
. "$(dirname "${BASH_SOURCE[0]}")/lib/facts.sh"

query=${1:?usage: facts-route.sh <service-or-path> [map.md]}
map=${2:-${SERVICE_MAP:-}}

[ -n "$map" ] || map=$(service_map_path || true)
if [ -z "$map" ] || [ ! -f "$map" ]; then
  echo "facts-route: no service map (no Service map fact, or its file is missing${map:+: $map})" >&2
  exit 2
fi

awk -v query="$query" -v file="$map" '
function trim(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
function cell(line, n,   parts) { split(line, parts, "|"); return trim(parts[n + 1]) }
function ticks(text, tokens,   n, rest, start) {
  n = 0; rest = text
  while ((start = index(rest, "`")) > 0) {
    rest = substr(rest, start + 1)
    if ((start = index(rest, "`")) == 0) break
    tokens[++n] = substr(rest, 1, start - 1)
    rest = substr(rest, start + 1)
  }
  return n
}
# how well a service row matches the query: 1000 for its name, the length of a source path the
# query lies under, 0 for no match
function score(line,   name, tokens, n, i, best, path) {
  name = cell(line, 1)
  if (tolower(name) == q) return 1000
  n = ticks(name, tokens)
  for (i = 1; i <= n; i++) if (tolower(tokens[i]) == q) return 1000
  if (index(q, "/") == 0) return 0
  best = 0
  n = ticks(cell(line, 2), tokens)
  for (i = 1; i <= n; i++) {
    path = tolower(tokens[i]); sub(/<.*/, "", path)
    if (index(path, "/") > 0 && index(q, path) > 0 && length(path) > best) best = length(path)
  }
  return best
}
function names(key, row,   tokens, n, i, want) {
  n = ticks(row, tokens)
  for (i = 1; i <= n; i++) {
    want = tokens[i]
    if (want == key) return 1
    if (want ~ /\*$/ && index(key, substr(want, 1, length(want) - 1)) == 1) return 1
  }
  return 0
}
BEGIN { q = tolower(query); tables = 0; inside = 0 }
/^\|/ {
  if (!inside) { inside = 1; tables++; kind[tables] = tolower(cell($0, 1)); head[tables] = $0; rows[tables] = 0; next }
  if (rows[tables] == 0 && sep[tables] == "") { sep[tables] = $0; next }
  line[tables, ++rows[tables]] = $0
  next
}
{ inside = 0 }
END {
  best = 0
  for (t = 1; t <= tables; t++) if (kind[t] == "service")
    for (r = 1; r <= rows[t]; r++) { s = score(line[t, r]); hit[t, r] = s; if (s > best) best = s }
  if (best == 0) {
    printf "facts-route: no row for %s in %s\n", query, file > "/dev/stderr"
    exit 1
  }
  matched = ""
  for (t = 1; t <= tables; t++) if (kind[t] == "service") {
    shown = 0
    for (r = 1; r <= rows[t]; r++) if (hit[t, r] == best) {
      if (!shown) { print head[t]; print sep[t]; shown = 1 }
      print line[t, r]; matched = matched "\n" line[t, r]
    }
  }
  for (t = 1; t <= tables; t++) if (kind[t] == "key") {
    shown = 0
    for (r = 1; r <= rows[t]; r++) {
      key = cell(line[t, r], 1); gsub(/`/, "", key)
      if (key != "" && names(key, matched)) {
        if (!shown) { print ""; print head[t]; print sep[t]; shown = 1 }
        print line[t, r]
      }
    }
  }
}' "$map"
