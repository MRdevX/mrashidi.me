#!/usr/bin/env bash
# PostToolUse (Edit, Write): format the edited file with a formatter the project already has (Biome, Prettier, Ruff,
# RuboCop or Standard, swift-format). Fails open: never blocks an edit, and never downloads a formatter.
set -uo pipefail

file=$(jq -r '.tool_input.file_path // empty' 2>/dev/null)
[ -n "$file" ] && [ -f "$file" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

has() { command -v "$1" >/dev/null 2>&1; }
any_file() {
  local candidate
  for candidate in "$@"; do [ -f "$candidate" ] && return 0; done
  return 1
}
run() { "$@" >/dev/null 2>&1; }

# A package's bin under Yarn PnP, run by node directly: `yarn exec` adds about 300 ms of Yarn start-up per edit.
pnp_main='const { dirname, join } = require("path"); const manifest = require.resolve(`${process.env.PNP_PKG}/package.json`); const { bin } = require(manifest); const file = join(dirname(manifest), typeof bin === "string" ? bin : bin[process.env.PNP_BIN]); process.argv.splice(1, 0, file); require(file);'
pnp_run() {
  local pkg=$1 bin=$2 loader=()
  shift 2
  [ -f .pnp.cjs ] && has node || return 1
  [ -f .pnp.loader.mjs ] && loader=(--experimental-loader ./.pnp.loader.mjs)
  PNP_PKG=$pkg PNP_BIN=$bin run node --require ./.pnp.cjs ${loader[@]+"${loader[@]}"} -e "$pnp_main" -- "$@"
}

# The project's own prettier binary, never its `prettier` script, which may format the whole repo.
with_prettier() {
  any_file .prettierrc .prettierrc.* prettier.config.* \
    || jq -e '.prettier // .dependencies.prettier // .devDependencies.prettier' package.json >/dev/null 2>&1 \
    || return 0
  local args=(--write --ignore-unknown "$file")
  if [ -x node_modules/.bin/prettier ]; then
    run node_modules/.bin/prettier "${args[@]}"
  elif pnp_run prettier prettier "${args[@]}"; then
    return 0
  elif [ -f yarn.lock ]; then
    has yarn && run yarn exec prettier "${args[@]}"
  elif [ -f pnpm-lock.yaml ]; then
    has pnpm && run pnpm exec prettier "${args[@]}"
  else
    has npx && run npx --no-install prettier "${args[@]}"
  fi
}

# `uv run --no-sync` uses the project's environment as it is; `uvx` could download ruff.
with_ruff() {
  any_file ruff.toml .ruff.toml || grep -q 'ruff' pyproject.toml 2>/dev/null || return 0
  local runner=(ruff)
  [ -f uv.lock ] && has uv && runner=(uv run --no-sync ruff)
  has "${runner[0]}" || return 0
  run "${runner[@]}" format --quiet "$file"
  run "${runner[@]}" check --fix --quiet "$file"
}

# Standard pulls in rubocop, so a lock file that names both means Standard.
with_rubocop() {
  local linter fix
  if grep -qE '^ +standard \(' Gemfile.lock 2>/dev/null; then
    linter=standardrb fix=--fix
  elif grep -qE '^ +rubocop \(' Gemfile.lock 2>/dev/null; then
    linter=rubocop fix=-A
  else
    return 0
  fi
  if has bundle; then
    run bundle exec "$linter" "$fix" "$file"
  elif has "$linter"; then
    run "$linter" "$fix" "$file"
  fi
}

case "$file" in
  *.py) with_ruff ;;
  *.rb) with_rubocop ;;
  *.swift) has swift-format && run swift-format format --in-place "$file" ;;
  *)
    if any_file biome.json biome.jsonc; then
      biome_args=(format --write --no-errors-on-unmatched "$file")
      if [ -x node_modules/.bin/biome ]; then
        run node_modules/.bin/biome "${biome_args[@]}"
      else
        pnp_run @biomejs/biome biome "${biome_args[@]}" || { [ -f .pnp.cjs ] && has yarn && run yarn exec biome "${biome_args[@]}"; }
      fi
    else
      case "$file" in
        *.js | *.jsx | *.mjs | *.cjs | *.ts | *.tsx | *.mts | *.cts | *.json | *.jsonc | *.md | *.mdx | *.yaml | *.yml | *.css | *.scss | *.less | *.vue) with_prettier ;;
      esac
    fi
    ;;
esac
exit 0
