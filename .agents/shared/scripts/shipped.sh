#!/usr/bin/env bash
# For a ticket key: find its PRs on GitHub and report, per merged PR, the
# EARLIEST published release tag that contains the merge commit.
# Usage: shipped.sh ABC-123 [owner]   (owner defaults to the current repo's GitHub owner)
#
# Monorepo note: a repo may publish several tag families (app@*,
# service-foo@*, ...). Only the family that drives the prod deploy
# counts. We prefer the family named after the repo itself and fall back to
# all tags when there is no such family.
#
# Perf note: tags published before the merge cannot contain it, so we only
# compare against tags published after mergedAt.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib/git.sh"

for tool in gh jq; do command -v "$tool" >/dev/null || { echo "shipped.sh: needs $tool" >&2; exit 1; }; done
key="${1:?usage: shipped.sh KEY [owner]}"
owner="${2:-$(default_owner)}"

echo "## PRs whose TITLE names $key"
echo

gh search prs "$key" --owner "$owner" --limit 50 \
  --json number,title,repository,state,url \
| jq -r --arg key "$key" '.[] | select(.title | test("\\b" + $key + "\\b"))
    | "\(.repository.nameWithOwner)\t\(.number)\t\(.state)\t\(.title)"' \
| while IFS=$'\t' read -r repo num state title; do
    echo "### $repo#$num [$state]"
    echo "$title"
    if [ "$state" != "merged" ]; then
      echo "  NOT MERGED -> nothing is deployed anywhere for this PR"
      echo
      continue
    fi
    if ! info=$(gh pr view "$num" --repo "$repo" --json mergeCommit,baseRefName,mergedAt \
      -q '[.mergeCommit.oid, .baseRefName, .mergedAt] | @tsv'); then
      echo "  could not read the PR; nothing reported for it"
      echo
      continue
    fi
    IFS=$'\t' read -r sha base merged <<<"$info"
    name="${repo##*/}"
    echo "  merged $merged into $base as ${sha:0:8}"
    echo "  STAGING: on $base since $merged — confirm the push-to-$base run went green"

    tags=$(gh release list --repo "$repo" --limit 100 \
      --json tagName,isDraft,publishedAt \
      | jq -r --arg n "$name" --arg m "$merged" '
          [ .[] | select((.isDraft | not) and .publishedAt > $m) ] as $all
          | ([ $all[] | select(.tagName | startswith($n + "@")) ]) as $fam
          | (if ($fam | length) > 0 then $fam else $all end)
          | sort_by(.publishedAt)
          | .[] | "\(.tagName)\t\(.publishedAt)"')

    found=""
    unknown=""
    while IFS=$'\t' read -r tag published; do
      [ -z "$tag" ] && continue
      ahead=$(gh api "repos/$repo/compare/$tag...$sha" --jq '.ahead_by' 2>/dev/null || echo "?")
      [ "$ahead" = "?" ] && unknown=1
      if [ "$ahead" = "0" ]; then
        echo "  PROD: first shipped in $tag (published $published)"
        found=1
        break
      fi
    done <<< "$tags"
    if [ -z "$found" ] && [ -n "$unknown" ]; then echo "  PROD: unknown (a tag compare failed; check by hand)"
    elif [ -z "$found" ]; then echo "  PROD: NOT in any published release tag yet"; fi
    echo
  done
