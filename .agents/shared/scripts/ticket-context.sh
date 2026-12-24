#!/usr/bin/env bash
# Gather everything known about a Jira ticket into readable Markdown.
# Usage: ticket-context.sh ABC-123 [outdir]   (Jira; field ids per the jira tracker adapter)
set -euo pipefail
command -v acli >/dev/null || { echo "ticket-context.sh: needs acli" >&2; exit 1; }

key="${1:?usage: ticket-context.sh KEY [outdir]}"
out="${2:-.}"
dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p "$out"
raw="$out/$key.json"

acli jira workitem view "$key" --fields '*all' --json > "$raw"

jq -r -L "$dir" 'include "adf";
  "# \(.key) — \(.fields.summary)\n",
  "| field | value |",
  "| --- | --- |",
  "| Type | \(.fields.issuetype.name) |",
  "| Status | \(.fields.status.name) |",
  "| Assignee | \(.fields.assignee.displayName // "-") |",
  "| Reporter | \(.fields.reporter.displayName // "-") |",
  "| Created | \(.fields.created) |",
  "| Updated | \(.fields.updated) |",
  "| Labels | \((.fields.labels // []) | join(", ")) |",
  "| Components | \(((.fields.components // []) | map(.name)) | join(", ")) |",
  "| Fix versions | \(((.fields.fixVersions // []) | map(.name)) | join(", ")) |",
  "| Sprints | \(((.fields.customfield_10010 // []) | map("\(.name) [\(.state)]")) | join(", ")) |",
  "| Parent | \(.fields.parent.key // "-") |",
  "",
  "## Dev panel (counts only — no URLs)\n",
  "```\n\(.fields.customfield_10000 // "none" | tostring | split(", json=")[0])\n```",
  "",
  "## Description\n",
  (.fields.description | adf2text),
  "",
  "## Linked issues\n",
  (((.fields.issuelinks // []) | map("- \(.type.name): \(.inwardIssue.key // .outwardIssue.key) — \(.inwardIssue.fields.summary // .outwardIssue.fields.summary // "")")) | join("\n")),
  "",
  "## Attachments\n",
  (((.fields.attachment // []) | map("- \(.filename) (\(.mimeType), by \(.author.displayName), \(.created))")) | join("\n")),
  "",
  "## Comments (\(.fields.comment.total // 0))\n",
  ((.fields.comment.comments // []) | map("### \(.author.displayName) — \(.created)\n\n\(.body | adf2text)\n") | join("\n---\n\n"))
' "$raw" > "$out/$key.md"

# Every URL mentioned anywhere in the ticket (this is how PRs are actually found).
jq -r '[.fields.description, .fields.comment.comments[]?.body] | ..
  | objects
  | (select(.type=="inlineCard" or .type=="blockCard") | .attrs.url),
    (select(.type=="text") | .marks[]? | select(.type=="link") | .attrs.href)' "$raw" \
  2>/dev/null | grep -v '^mailto:' | sort -u > "$out/$key.urls.txt" || true

echo "$out/$key.md"
