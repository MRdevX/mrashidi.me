---
name: facts-check
description: >-
  Setup: Finds drift between what the Project facts and local rules say and what the repo is: paths
  that no longer exist, rule globs that match no file, commands that are no longer scripts, service
  map rows that point nowhere. Proposes the edit for each and changes nothing without a go. Use
  when a repo was restructured, moved or renamed, when a skill reports a missing path or a stale
  fact, or when asked whether AGENTS.md, CLAUDE.md or `.claude/rules` are still true. Writing the
  facts for the first time is `/onboard`.
argument-hint: "[extra facts file ...]"
---

Skills trust the Project facts (house rules §9). A fact that points at a folder that moved does not
fail loudly: the check that reads it finds nothing and reports clean. This skill finds those
entries. It reads files and git only, and never edits a facts or rule file before the user says go.

## 1. Run the check

[`facts-check.mjs`](../../shared/scripts/facts-check.mjs) `[extra facts file ...]`, run with `node` from the repo. It
reads `AGENTS.md`, `CLAUDE.md` and `CLAUDE.local.md` of the main checkout and of its parent folder,
`.claude/rules/*.md`, and any file passed (a reference the facts point at, a service map kept
elsewhere).

| It checks | Stale when |
| --- | --- |
| Every backticked path | it does not exist in the repo, beside the file, or under `~` |
| Every `paths:` glob in a rule file's frontmatter | it matches no tracked file, so the rule never loads |
| Every `yarn x`, `pnpm x`, `npm run x`, `make x` | `x` is no `package.json` script or Makefile target |
| The **Service map**, when the fact exists | a row's source path is gone, or a row names a key no Key table has |

Output is one `file:line: <what is stale>` per problem and a last line
`facts-check: <n> stale, <m> not checked`. Exit 0 clean, 1 stale, 2 nothing to check: on 2, say
that the repo has no facts yet and point to `/onboard`.

## 2. Judge each line

The script matches text, so read every hit in its file before calling it drift:

| The line is | Then |
| --- | --- |
| A path or script that moved or was renamed | Find where it went (`git log --diff-filter=R --name-status -- <old>`, `git log -S`), and propose the new value |
| A path or script that was deleted | Propose removing the sentence or row, or `none` for a fact |
| A rule glob that matches nothing | Propose the glob that matches the files the rule is about, checked with `git ls-files ':(glob)<pattern>'` |
| An example, a path in another repo, a file that is created on demand | Not drift. Leave it, and count it under "left alone" |
| `not checked` | Say why (a sibling repo that is not cloned, a name that may be a binary). Never report it as fine |

A fact that is stale in one file is often repeated in another (the facts table, a rule, a
reference): `grep -rn` the old value across the facts files and fix every copy in one edit.

## 3. Propose, then edit

Show one table and stop. After the user says go, make the edits they kept, run the script again,
and show the new last line. Files outside the repo (a parent folder's `CLAUDE.md`, a dotfiles
reference) are edited where they live; a tracked file is changed on a branch, like any other
change.

## Report

| File:line | Says | Is | Proposed edit |
| --- | --- | --- | --- |

Then: the count left alone and why, the entries not checked, and the script's last line. Nothing
stale: one line saying so, with the number of files read.
