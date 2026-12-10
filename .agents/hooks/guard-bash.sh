#!/usr/bin/env bash
# PreToolUse (Bash): block force pushes, pushes to the default branch, deploys, rm -rf outside the project and
# DROP/TRUNCATE on a remote database; scan staged changes with gitleaks before a commit.
# Fails open on its own errors: a broken hook must not block every Bash call.
set -uo pipefail

input=$(cat)
command=$(jq -r '.tool_input.command // empty' <<<"$input")
[ -n "$command" ] || exit 0
cwd=$(jq -r '.cwd // empty' <<<"$input")
cwd=${cwd:-$PWD}

block() {
  echo "Blocked by house-rules guard: $1. Ask the user to run it themselves if it is intended." >&2
  exit 2
}

shopt -s nocasematch
segments=$(printf '%s\n' "$command" | awk '{ gsub(/&&|\|\||;/, "\n"); print }')

while IFS= read -r segment; do
  read -r -a words <<<"$segment"
  [ ${#words[@]} -gt 0 ] || continue

  if [[ "$segment" =~ (^|[[:space:]])git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+push([[:space:]]|$) ]]; then
    [[ "$segment" =~ [[:space:]](-f|--force|--force-with-lease)([[:space:]=]|$) ]] && block "force push"
    [[ "$segment" =~ [[:space:]]\+[^[:space:]]+ ]] && block "force push (+refspec)"
    [[ "$segment" =~ [[:space:]:](main|master)([[:space:]]|$) ]] && block "push to the default branch"
  fi

  # Secret scan of the staged changes before an agent commits. Skipped where gitleaks is not installed.
  if [[ "$segment" =~ (^|[[:space:]])git([[:space:]]+-C[[:space:]]+([^[:space:]]+))?[[:space:]]+commit([[:space:]]|$) ]] && command -v gitleaks >/dev/null; then
    repo="${BASH_REMATCH[3]:-$cwd}"
    [[ "$repo" == /* ]] || repo="$cwd/$repo"
    if ! report=$(cd "$repo" 2>/dev/null && gitleaks git --staged --redact --no-banner --log-level error 2>&1); then
      echo "$report" >&2
      block "gitleaks found a secret in the staged changes (unstage it, or add a .gitleaksignore entry if it is a false positive)"
    fi
  fi

  [[ "$segment" =~ (^|[[:space:]])wrangler[[:space:]]+deploy([[:space:]]|$) ]] && block "wrangler deploy (deploys go through CI)"
  [[ "$segment" =~ (^|[[:space:]])wrangler[[:space:]]+d1[[:space:]].*--remote ]] && block "wrangler d1 against the remote database"
  [[ "$segment" =~ (^|[[:space:]])terraform[[:space:]]+(apply|destroy)([[:space:]]|$) ]] && block "terraform apply/destroy"

  if [[ "$segment" =~ (^|[[:space:]])rm[[:space:]]+-[a-z]*r[a-z]*f|(^|[[:space:]])rm[[:space:]]+-[a-z]*f[a-z]*r ]]; then
    for word in "${words[@]:1}"; do
      [[ "$word" == -* || "$word" == rm ]] && continue
      # shellcheck disable=SC2088 # matches the literal text of the command, nothing expands
      case "$word" in
        /tmp/*|/private/tmp/*|/private/var/folders/*|/var/folders/*) continue ;;
        /|/*|'~'|'~/'*|'$HOME'*|'${HOME}'*|..|../*) ;;
        *) continue ;;
      esac
      resolved="${word/#\~/$HOME}"
      [[ -n "${CLAUDE_PROJECT_DIR:-}" && "$resolved" == "$CLAUDE_PROJECT_DIR"/* ]] && continue
      block "rm -rf outside the project ($word)"
    done
  fi

  if [[ "$segment" =~ (drop|truncate)[[:space:]]+(table|database|schema) ]]; then
    url="${DATABASE_URL:-}"
    [[ "$segment" =~ postgres(ql)?://[^[:space:]\'\"]+ ]] && url="${BASH_REMATCH[0]}"
    [[ -z "$url" || "$url" =~ @(localhost|127\.0\.0\.1|postgres|db)[:/] ]] || block "DROP/TRUNCATE against a non-local database"
  fi
done <<<"$segments"
exit 0
