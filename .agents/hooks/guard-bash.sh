#!/usr/bin/env bash
# PreToolUse (Bash): block force pushes, pushes to the default branch, deploys and cluster or infrastructure
# changes (wrangler, kubectl, helm, terraform, tofu, terragrunt, gcloud), rm -rf outside the project and
# DROP/TRUNCATE run against a remote database; scan staged changes with gitleaks before a commit.
# Fails open on its own errors: a broken hook must not block every Bash call.
set -uo pipefail

command -v jq >/dev/null || { echo "house-rules guard: jq is not installed, so Bash commands are not checked" >&2; exit 0; }
# One jq call; the command keeps its newlines.
{ IFS= read -r cwd; command=$(cat); } < <(jq -r '(.cwd // ""), (.tool_input.command // "")' 2>/dev/null)
[ -n "$command" ] || exit 0
cwd=${cwd:-$PWD}

shopt -s nocasematch
# Every rule below needs one of these words, so most commands stop here without splitting into segments.
[[ "$command" =~ push|commit|wrangler|terraform|tofu|terragrunt|kubectl|helm|gcloud|rm|drop|truncate ]] || exit 0

block() {
  echo "Blocked by house-rules guard: $1. Ask the user to run it themselves if it is intended." >&2
  exit 2
}

# The non-flag words after each use of a CLI in the segment, one use per line. $2 matches its flags that take a value.
subcommands() {
  local tool=$1 value_flags=$2 i word line
  for ((i = 0; i < ${#words[@]}; i++)); do
    [[ "${words[i]}" == "$tool" || "${words[i]}" == */"$tool" ]] || continue
    line=""
    for ((i++; i < ${#words[@]}; i++)); do
      word=${words[i]}
      [[ "$word" == "|" ]] && break
      if [[ "$word" == -* ]]; then
        [[ "$word" != *=* && -n "$value_flags" && "$word" =~ ^($value_flags)$ ]] && ((i++))
        continue
      fi
      line+="$word "
    done
    printf '%s\n' "$line"
  done
}

# Every word after each use of a CLI in the segment, flags included, one use per line.
subcommands_all() {
  local i line
  for ((i = 0; i < ${#words[@]}; i++)); do
    [[ "${words[i]}" == "$1" || "${words[i]}" == */"$1" ]] || continue
    line=""
    for ((i++; i < ${#words[@]}; i++)); do
      [[ "${words[i]}" == "|" ]] && break
      line+="${words[i]} "
    done
    printf '%s\n' "$line"
  done
}

# Whether a stage of the segment's pipeline can execute SQL: every stage that is not a plain search or read tool counts.
runs_sql() {
  local stages stage parts
  IFS='|' read -r -a stages <<<"$1"
  for stage in ${stages[@]+"${stages[@]}"}; do
    read -r -a parts <<<"$stage"
    while [[ ${#parts[@]} -gt 0 && "${parts[0]}" =~ ^(sudo|[a-z_][a-z0-9_]*=.*)$ ]]; do parts=(${parts[@]+"${parts[@]:1}"}); done
    [[ ${#parts[@]} -gt 0 ]] || continue
    [[ "${parts[0]}" =~ ^(rg|grep|egrep|fgrep|zgrep|ag|ack|git|cat|bat|less|more|head|tail|wc|sort|uniq|cut|find|fd|ls|echo|printf|sed|awk|jq)$ && ! "$stage" =~ [[:space:]]-(exec|execdir|x|X)[[:space:]] ]] || return 0
  done
  return 1
}

# git, then any global options (-C <dir>, -c <key=value>, --no-pager, ...), then the subcommand.
git_global='(^|[[:space:]/])git(([[:space:]]+(-[Cc][[:space:]]+[^[:space:]]+|--(git-dir|work-tree|namespace)[[:space:]]+[^[:space:]]+|-[^[:space:]]+))*)[[:space:]]+'

postgres_url='postgres(ql)?://[^[:space:]'\''";]+'

segments=$(printf '%s\n' "$command" | awk '{ gsub(/&&|\|\||;/, "\n"); print }')

while IFS= read -r segment; do
  read -r -a words <<<"$segment"
  [ ${#words[@]} -gt 0 ] || continue

  if [[ "$segment" =~ ${git_global}push([[:space:]]|$) ]]; then
    [[ "$segment" =~ [[:space:]](-f|--force|--force-with-lease)([[:space:]=]|$) ]] && block "force push"
    [[ "$segment" =~ [[:space:]]\+[^[:space:]]+ ]] && block "force push (+refspec)"
    [[ "$segment" =~ [[:space:]:](refs/heads/)?(main|master)([[:space:]]|$) ]] && block "push to the default branch"
  fi

  if [[ "$segment" =~ ${git_global}commit([[:space:]]|$) ]] && command -v gitleaks >/dev/null; then
    repo=$cwd
    read -r -a options <<<"${BASH_REMATCH[2]}"
    for ((i = 0; i < ${#options[@]} - 1; i++)); do
      [ "${options[i]}" = -C ] && repo=${options[i + 1]/#\~/$HOME}
    done
    [[ "$repo" == /* ]] || repo="$cwd/$repo"
    scans=(--staged)
    [[ " ${segment#*commit}" =~ [[:space:]](--all|-[[:alpha:]]*a[[:alpha:]]*)([[:space:]]|$) ]] && scans+=(--pre-commit)
    for scan in "${scans[@]}"; do
      report=$(cd "$repo" 2>/dev/null && gitleaks git "$scan" --redact --no-banner --log-level error --exit-code 99 2>&1)
      [[ $? == 99 ]] || continue
      echo "$report" >&2
      block "gitleaks found a secret in the changes this commit takes (unstage it, or add a .gitleaksignore entry if it is a false positive)"
    done
  fi

  [[ "$segment" =~ (^|[[:space:]])wrangler[[:space:]]+deploy([[:space:]]|$) ]] && block "wrangler deploy (deploys go through CI)"
  [[ "$segment" =~ (^|[[:space:]])wrangler[[:space:]]+d1[[:space:]].*--remote ]] && block "wrangler d1 against the remote database"
  for tool in terraform tofu terragrunt; do
    [[ "$segment" == *"$tool"* ]] || continue
    [[ $'\n'"$(subcommands "$tool" '--working-dir|--terragrunt-working-dir')" =~ $'\n'((run-all|run)[[:space:]]+)?(apply|destroy)[[:space:]] ]] \
      && block "$tool ${BASH_REMATCH[3]} (infrastructure changes go through CI)"
  done
  if [[ "$segment" == *kubectl* ]]; then
    [[ $'\n'"$(subcommands kubectl '-n|--namespace|--context|--cluster|--kubeconfig|--user|--as|-s|--server')" =~ $'\n'(apply|create|replace|delete|exec|run|edit|patch|set|label|annotate|scale|drain|cordon|rollout[[:space:]]+(restart|undo))[[:space:]] ]] \
      && block "kubectl ${BASH_REMATCH[1]} (changes a live cluster)"
  fi
  if [[ "$segment" == *helm* ]]; then
    [[ $'\n'"$(subcommands helm '-n|--namespace|--kube-context|--kubeconfig')" =~ $'\n'(upgrade|install|uninstall|delete|rollback)[[:space:]] ]] \
      && block "helm ${BASH_REMATCH[1]} (changes a release on a live cluster)"
  fi
  if [[ "$segment" == *gcloud* ]]; then
    while IFS= read -r line; do
      read -r -a parts <<<"$line"
      path=""
      for part in ${parts[@]+"${parts[@]}"}; do
        [[ "$part" =~ ^[a-z][a-z-]*$ && ! "$part" =~ ^(read|list|describe|tail)$ ]] || break
        path+=" $part"
        [[ "$part" =~ ^(deploy|delete)$ ]] && block "gcloud$path (changes live cloud resources)"
      done
    done <<<"$(subcommands gcloud '--project|--account|--configuration|--region|--zone|--format')"
  fi

  if [[ "$segment" =~ (^|[[:space:]/])rm[[:space:]] ]]; then
    while IFS= read -r line; do
      read -r -a parts <<<"${line//[\"\']/}"
      recursive=0 force=0 targets=()
      for part in ${parts[@]+"${parts[@]}"}; do
        case "$part" in
          --recursive) recursive=1 ;;
          --force) force=1 ;;
          --*) ;;
          -*) [[ "$part" == *[rR]* ]] && recursive=1; [[ "$part" == *f* ]] && force=1 ;;
          *) targets+=("$part") ;;
        esac
      done
      ((recursive && force)) || continue
      for word in ${targets[@]+"${targets[@]}"}; do
        # shellcheck disable=SC2088 # matches the literal text of the command, nothing expands
        case "$word" in
          *..*) ;;
          /tmp/*|/private/tmp/*|/private/var/folders/*|/var/folders/*) continue ;;
          /|/*|'~'|'~/'*|'$HOME'*|'${HOME}'*) ;;
          *) continue ;;
        esac
        resolved="${word/#\~/$HOME}"
        [[ "$word" != *..* && -n "${CLAUDE_PROJECT_DIR:-}" && "$resolved" == "$CLAUDE_PROJECT_DIR"/* ]] && continue
        block "rm -rf outside the project ($word)"
      done
    done <<<"$(subcommands_all rm)"
  fi

  if [[ "$segment" =~ (drop|truncate)[[:space:]]+(table|database|schema) ]] && runs_sql "$segment"; then
    url="${DATABASE_URL:-}"
    [[ "$command" =~ $postgres_url ]] && url="${BASH_REMATCH[0]}"
    [[ -z "$url" || "$url" =~ @(localhost|127\.0\.0\.1|postgres|db)[:/] ]] || block "DROP/TRUNCATE against a non-local database"
  fi
done <<<"$segments"
exit 0
