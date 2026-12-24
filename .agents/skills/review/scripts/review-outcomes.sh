#!/usr/bin/env bash
# List the user's review threads since a date and what happened to each, for calibration.
#   review-outcomes.sh 2026-11-10 [owner]   # markdown table on stdout; owner defaults to the current repo's
# Columns: PR · label (bold prefix of the comment) · resolved · outdated (the line changed later) ·
# PR state · first reply by someone else · thread link. No judgement; calibration classifies.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/../../../shared/scripts/lib/git.sh"
since=${1:?usage: review-outcomes.sh <YYYY-MM-DD> [owner]}
owner=${2:-$(default_owner)}
me=$(gh api user -q .login)
[[ $(gh api "users/$owner" -q .type) == Organization ]] && scope=org || scope=user

# ponytail: first 50 PRs and 100 threads per PR, no pagination; enough for one sprint.
result=$(gh api graphql -f q="$scope:$owner is:pr reviewed-by:$me updated:>=$since" -f query='
query($q: String!) {
  search(query: $q, type: ISSUE, first: 50) {
    issueCount
    nodes { ... on PullRequest {
      number state repository { name }
      reviewThreads(first: 100) { nodes {
        isResolved isOutdated
        comments(first: 20) { nodes { author { login } body url } }
      } }
    } }
  }
}')
count=$(jq '.data.search.issueCount' <<<"$result")
((count <= 50)) || echo "review-outcomes.sh: $count PRs match; only the first 50 are listed" >&2
jq -r --arg me "$me" <<<"$result" '
  def clip: gsub("[\r\n]+"; " ") | gsub("\\|"; "\\|") | .[0:120];
  "| PR | Label | Resolved | Outdated | PR state | Reply | Thread |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  (.data.search.nodes[] | . as $pr | .reviewThreads.nodes[]
    | select(.comments.nodes[0].author.login == $me)
    | .comments.nodes as $c
    | ($c[0].body | capture("^\\*\\*(?<l>Blocker|Should fix|Suggestion|Question)") .l // "none") as $label
    | ([$c[] | select(.author.login != $me)][0].body // "" | clip) as $reply
    | "| \($pr.repository.name)#\($pr.number) | \($label) | \(.isResolved) | \(.isOutdated) | \($pr.state) | \($reply) | [link](\($c[0].url)) |")'
