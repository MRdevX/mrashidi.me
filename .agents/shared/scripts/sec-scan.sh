#!/usr/bin/env bash
# Security scan of what a branch changed, committed or not. Read-only, secrets redacted.
#   sec-scan.sh <base> [repo]    base is the ref the branch is compared to, e.g. origin/main
#   sec-scan.sh --all [repo]     every tracked file and the whole git history, for a maintenance pass
# Runs what is installed and what the changed files call for, and names what it skipped:
#   secrets   gitleaks on every changed file; with --all, on the git history
#   sast      semgrep on the changed files, with the rule files in $SEC_SCAN_SEMGREP_CONFIG
#             (space-separated paths; default: the repo's .semgrep.yml or .semgrep/)
#   deps      advisories for a changed lockfile: osv-scanner, else the package manager's audit
#   actions   actionlint and zizmor on changed workflow files
# With --all, "changed" reads "tracked": every lockfile and every workflow is scanned.
# Exit 0 clean, 1 findings, 2 usage. Findings in a changed file may be older than the branch.
# -e is off on purpose: each scanner's exit status is collected, not fatal.
set -uo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/usage.sh"
base=${1:-}; repo=${2:-.}
[[ -n $base ]] || { usage; exit 2; }
cd "$repo" && cd "$(git rev-parse --show-toplevel)" || exit 2
all=0; scope=changed; targets=()
list() { git diff --name-only --diff-filter=ACMR "$mb"; git ls-files --others --exclude-standard; }
if [[ $base == --all ]]; then
  all=1; scope=tracked; targets=(.)
  list() { git ls-files; }
else
  mb=$(git merge-base "$base" HEAD) || { echo "sec-scan.sh: no merge-base with $base" >&2; exit 2; }
fi

files=()
while IFS= read -r f; do [[ -f $f ]] && files+=("$f"); done < <(list | sort -u)
[[ ${#files[@]} -gt 0 ]] || { echo "sec-scan: no $scope files${mb:+ against $base}"; exit 0; }
[[ $all == 1 ]] || targets=("${files[@]}")

found=0
have() { command -v "$1" >/dev/null; }
report() { # report <name> <status> [output]
  echo "== $1: $2"; [[ -n ${3:-} ]] && echo "$3"
  [[ $2 == findings ]] && found=1; return 0; }
run() { # run <name> <command...>: clean on exit 0, findings otherwise
  local name=$1 out; shift
  if out=$("$@" 2>&1); then report "$name" clean; else report "$name" findings "$out"; fi; }
in_dir() { local d=$1; shift; (cd "$d" && "$@"); }
changed() { printf '%s\n' "${files[@]}" | grep -E "$1"; }

if ! have gitleaks; then report secrets "skipped (gitleaks not installed)"
elif [[ $all == 1 ]]; then run "secrets (history)" gitleaks git --redact --verbose --no-banner --no-color --log-level error .
else
  out=""
  for f in "${files[@]}"; do
    hit=$(gitleaks dir "$f" --redact --verbose --no-banner --no-color --log-level error 2>&1) || out+="$hit"$'\n'
  done
  if [[ -n $out ]]; then report secrets findings "$out"; else report secrets clean; fi
fi

config=${SEC_SCAN_SEMGREP_CONFIG:-}
if [[ -z $config ]]; then for c in .semgrep.yml .semgrep; do [[ -e $c ]] && config=$c && break; done; fi
if ! have semgrep; then report sast "skipped (semgrep not installed)"
elif [[ -z $config ]]; then report sast "skipped (no rule files: set SEC_SCAN_SEMGREP_CONFIG or add .semgrep.yml)"
else
  args=()
  for c in $config; do args+=(--config "$c"); done
  run sast semgrep scan "${args[@]}" --metrics=off --disable-version-check --error --quiet "${targets[@]}"
fi

locks=$(changed "$LOCKFILES" || true)
if [[ -z $locks ]]; then report deps "skipped (no lockfile $scope)"
elif have osv-scanner; then
  args=()
  while IFS= read -r l; do args+=(--lockfile "$l"); done <<<"$locks"
  out=$(osv-scanner "${args[@]}" 2>&1)
  case $? in # https://google.github.io/osv-scanner/output/#return-codes
    0) report deps clean ;;
    1) report deps findings "$out" ;;
    128) report deps "skipped (osv-scanner found no packages)" ;;
    *) report deps "skipped (osv-scanner failed)" "$out" ;;
  esac
else
  ran=0
  while IFS= read -r l; do
    dir=$(dirname "$l")
    case ${l##*/} in
      yarn.lock)
        if [[ -f $dir/.yarnrc.yml ]]; then run "deps ($l)" in_dir "$dir" yarn npm audit --all --recursive --severity high
        else run "deps ($l)" in_dir "$dir" yarn audit --level high; fi; ran=1 ;;
      pnpm-lock.yaml) have pnpm && { run "deps ($l)" in_dir "$dir" pnpm audit --audit-level high; ran=1; } ;;
      package-lock.json) run "deps ($l)" in_dir "$dir" npm audit --audit-level=high; ran=1 ;;
      requirements*.txt) have pip-audit && { run "deps ($l)" pip-audit -r "$l"; ran=1; } ;;
    esac
  done <<<"$locks"
  [[ $ran == 1 ]] || report deps "skipped (no osv-scanner or audit tool for: ${locks//$'\n'/ })"
fi

flows=()
while IFS= read -r f; do [[ -n $f ]] && flows+=("$f"); done < <(changed '^\.github/workflows/.*\.ya?ml$' || true)
if [[ ${#flows[@]} -eq 0 ]]; then report actions "skipped (no workflow $scope)"
else
  if have actionlint; then run actionlint actionlint "${flows[@]}"; else report actionlint "skipped (not installed)"; fi
  if have zizmor; then run zizmor zizmor --offline --min-severity medium "${flows[@]}"; else report zizmor "skipped (not installed)"; fi
fi

exit $found
