#!/usr/bin/env bash
# Facts about a diff, from file names and line counts only, so the lead picks reviewers before reading it.
# Usage: diff-facts.sh <base> [head]
#   base  the ref the branch is compared to (its merge-base is used), e.g. origin/main
#   head  a commit; default is the working tree: committed, staged, unstaged and untracked files
#
# Prints, in this order, one `key: value` per line; a list key prints its count, then one
# indented path per line, or `none`:
#   files, lines, packages, tests_only, docs_only, migrations, security_surface, contracts, infra,
#   reviewers
# reviewers is the set to start: `standards spec` for any code, plus `security` when
# security_surface, infra or contracts is not empty, plus `contracts` when contracts is not empty;
# `none` for a docs-only or empty diff.
#
# security_surface is a file-name reading of the trigger table in shared/references/security.md.
# A surface the name does not show (a query inside a service file) is not seen here, so the table
# still decides when the diff is read. contracts matches the backticked paths and globs of the
# Consumers Project fact in AGENTS.md / CLAUDE.md / CLAUDE.local.md of the repo's main checkout or
# of its parent folder. File contents are never read; .env* files are named, never opened.
# Exit 0: facts printed. 2: usage, not a repo, or no merge-base.
set -euo pipefail
export LC_ALL=C # one sort order on every machine: the lists below are compared and diffed
. "$(dirname "${BASH_SOURCE[0]}")/lib/git.sh"
. "$(dirname "${BASH_SOURCE[0]}")/lib/facts.sh"
. "$(dirname "${BASH_SOURCE[0]}")/lib/usage.sh"

base=${1:-}
head=${2:-}
[ -n "$base" ] || { usage; exit 2; }
top=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "diff-facts: not a git repository" >&2; exit 2; }
cd "$top"
mb=$(git merge-base "$base" "${head:-HEAD}" 2>/dev/null) || { echo "diff-facts: no merge-base with $base" >&2; exit 2; }

TESTS='(^|/)(tests?|__tests__|specs?|e2e|fixtures|__mocks__|__snapshots__)/|[._-](test|spec)\.[A-Za-z]+$|(^|/)test_[^/]*\.py$|\.snap$'
DOCS='\.md$|^docs/'
MIGRATIONS='(^|/)migrations?/|^db/migrate/|\.sql$|(^|/)alembic/versions/|(^|/)prisma/migrations/'
INFRA='\.(tf|tfvars|hcl)$|(^|/)(charts?|helm|helmfile\.d)/|(^|/)Chart\.ya?ml$|(^|/)values[^/]*\.ya?ml$|(^|/)Dockerfile[^/]*$|\.dockerfile$|(^|/)(docker-)?compose[^/]*\.ya?ml$|^\.github/(workflows|actions)/|^\.gitlab-ci\.yml$|^\.circleci/|(^|/)Jenkinsfile$'
# One alternation per row of the trigger table in security.md; matched case-insensitively.
SURFACE_PARTS=(
  # who may do what
  'auth|login|logout|session|token|jwt|guard|middleware|permission|tenan(t|cy)|password|credential'
  '(^|[/._-])(roles?|polic(y|ies)|acl|rbac|scopes?)([/._-]|$)'
  # entry points
  'controller|webhook|resolver|consumer|subscriber'
  '(^|[/._-])(routes?|router|handlers?|rpc|grpc|proto|cron|jobs?|listeners?|cli)([/._-]|$)|\.proto$'
  # untrusted input
  'validat|sanitiz|deserializ|upload|redirect'
  '(^|[/._-])(dtos?|schemas?|parsers?|pipes?)([/._-]|$)'
  # data access
  'repositor'
  '(^|[/._-])(quer(y|ies)|dao|cache|entit(y|ies)|models?)([/._-]|$)|\.sql$'
  # sensitive data
  '(^|[/._-])(log(s|ger|ging)?|audit|exports?|payloads?|events?|pii|mask(ing)?)([/._-]|$)'
  # crypto and secrets
  'crypt|secret|signature|signing'
  '(^|[/._-])(hash(ing)?|keys?|kms|vault|certs?)([/._-]|$)|(^|/)\.env'
  # supply chain: the lockfiles sec-scan.sh audits (deploy files are the infra key)
  "$LOCKFILES"
)
SURFACE=$(IFS='|'; echo "${SURFACE_PARTS[*]}")

if [ -n "$head" ]; then
  files=$(git diff --name-only "$mb" "$head" | sort -u)
  stat=$(git diff --numstat "$mb" "$head")
  untracked=""
else
  untracked=$(git ls-files --others --exclude-standard)
  files=$({ git diff --name-only "$mb"; printf '%s\n' "$untracked"; } | sed '/^$/d' | sort -u)
  stat=$(git diff --numstat "$mb")
fi

pick() { printf '%s\n' "$files" | sed '/^$/d' | grep -E "$@" || true; }
count() { printf '%s\n' "$1" | sed '/^$/d' | wc -l | tr -d ' '; }
list() { # list <key> <newline-separated values>
  if [ -z "$2" ]; then echo "$1: none"; return; fi
  echo "$1: $(count "$2")"
  printf '%s\n' "$2" | sed 's/^/  /'
}

total=$(count "$files")
added=$(printf '%s\n' "$stat" | awk '$1 ~ /^[0-9]+$/ { a += $1 } END { print a + 0 }')
deleted=$(printf '%s\n' "$stat" | awk '$2 ~ /^[0-9]+$/ { d += $2 } END { print d + 0 }')
while IFS= read -r f; do
  [ -n "$f" ] && [ -f "$f" ] || continue
  case ${f##*/} in .env*) continue ;; esac
  added=$((added + $(wc -l <"$f" | tr -d ' ')))
done <<<"$untracked"

packages=$(printf '%s\n' "$files" | sed '/^$/d' | awk -F/ '
  NF == 1 { print "."; next }
  $1 ~ /^(apps|packages|services|libs)$/ && NF > 2 { print $1 "/" $2; next }
  { print $1 }' | sort -u)

only() { # only <pattern>: yes when there are files and every one matches
  [ "$total" -gt 0 ] && [ -z "$(pick -v "$1")" ] && echo yes || echo no
}
tests_only=$(only "$TESTS")
docs_only=$(only "$DOCS")

migrations=$(pick "$MIGRATIONS")
infra=$(pick "$INFRA")
surface=$(pick -v "$TESTS|$DOCS" | grep -iE "$SURFACE" || true)

fact_list=()
while IFS= read -r fact_file; do fact_list+=("$fact_file"); done < <(fact_files .)
consumer_rows=$(fact_rows Consumers ${fact_list[@]+"${fact_list[@]}"})
# Backticked tokens of the Consumers fact that can be a path or glob in this repo.
consumer_patterns() {
  { grep -oE '`[^`]+`' <<<"$consumer_rows" || true; } | tr -d '`' \
    | sed -E 's/<[^>]*>/*/g; s#^\./##; s#/+$##' | grep -E '[/*]|\.[A-Za-z0-9]+$' | grep -vE '[[:space:]]|^[/~]|://' | sort -u || true
}
contracts=""
contracts_state=known
if [ -z "$consumer_rows" ]; then
  contracts_state="unknown (no Consumers fact)"
else
  patterns=$(consumer_patterns)
  if [ -z "$patterns" ]; then
    contracts_state="unknown (the Consumers fact names no paths)"
  else
    while IFS= read -r f; do
      [ -n "$f" ] || continue
      while IFS= read -r pattern; do
        # shellcheck disable=SC2053 # the right side is a glob on purpose
        if [[ $f == $pattern ]] || [[ $f == $pattern/* ]]; then contracts+="$f"$'\n'; break; fi
      done <<<"$patterns"
    done <<<"$files"
    contracts=${contracts%$'\n'}
  fi
fi

reviewers=none
if [ "$total" -gt 0 ] && [ "$docs_only" = no ]; then
  reviewers="standards spec"
  if [ -n "$surface$infra$contracts" ]; then reviewers+=" security"; fi
  if [ -n "$contracts" ]; then reviewers+=" contracts"; fi
fi

echo "files: $total"
echo "lines: +$added -$deleted"
list packages "$packages"
echo "tests_only: $tests_only"
echo "docs_only: $docs_only"
list migrations "$migrations"
list security_surface "$surface"
if [ "$contracts_state" = known ]; then list contracts "$contracts"; else echo "contracts: $contracts_state"; fi
list infra "$infra"
echo "reviewers: $reviewers"
