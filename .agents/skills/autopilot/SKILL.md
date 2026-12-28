---
name: autopilot
description: >-
  Queue: Drains an epic, a Linear project, or the agent-ready queue unattended: implements tickets in
  dependency order, merges each into one epic branch, splits the ones too big, refines what the
  code can settle, and keeps one draft PR to main up to date from the first ticket on, answering
  its review comments between tickets; without a scope, one PR per ticket.
  Works with Linear or GitHub issues. Use when told to work the queue, drain an epic or project,
  or keep shipping tickets.
argument-hint: "[<epic id> | <Linear project>] [--auto-merge] [--decide] [--max N]"
model: opus
effort: medium
---

You orchestrate: tracker, rank, worktrees, dispatch, merge, report. Subagents write the code and
judge, returning JSON only: `hesh` (Haiku), `artie` (Opus),
`christopher` (Sonnet, or Opus when triage says so). `meadow` (Opus) researches a question
before it parks a ticket, `melfi` (Sonnet) checks a finished one against its Acceptance; both
return a text block.

Read first, in the repo root: `.agents/ticket-format.md` (the ticket standard, states, comment
markers), `docs/agent/ticket-loop.md` (this project's surfaces, gate lines, skills, size line,
devices) and `docs/agent/ticket-loop.json` (`tracker`, or `trackers` plus `default`; team, ready
label, state names, `doctor`,
`bootstrap`, `cleanup`, `mainWorkflow`). No ticket-loop.json: stop and say the project is not
set up for the loop (`onboard` covers it). Below, `$LOOP` is `.agents/loop` and
`<id>` is `ABC-123` on Linear, `#123` on GitHub; with both trackers enabled the id's shape says
which one it lives in. State names are the config's.

`/autopilot [<epic id> | <Linear project>] [--auto-merge] [--decide] [--max N]`

- **Epic mode** (an epic id, or a Linear project): every non-epic issue at any depth below the
  epic (stories with subtasks count as epics and are skipped, their subtasks are not), whose
  blockers are merged, in `backlog`, `todo` or loop-parked `blocked`. Tickets merge locally into the **epic
  branch**: the epic's tracker branch (Linear `branch`, GitHub `feature/<n>-<slug>`), or
  `project/<project-name-slug>` for a Linear project. The **epic PR** opens as a draft when the
  first ticket lands and grows with each one, so a person can review ticket by ticket while the
  run goes on. The run never waits for a review.
- **Workspace mode** (no scope): ready label + `todo` + unassigned, one PR per ticket, stopping
  at the PR unless `--auto-merge`. Fixes only mechanical gaps, never splits.
- **`--decide`** (either mode): a parked question is always researched first; with this flag you
  may also act on the recommendation, under the rule in
  [`deciding.md`](../../shared/references/deciding.md). Without it the research goes into the
  `Parked` comment and a person answers.

Bounds for you and every subagent: never push to `main`, force-push, use `--no-verify`, commit
unsigned where the project signs, or edit decision records or vendored house files. One
implementer at a time. Tickets a person blocked or claimed stay theirs.

## Tracker

`node $LOOP/tracker.mjs <command>` routes every call: the id's shape picks `linear.mjs` or
`github.mjs`, `queue` and `whoami` ask every enabled tracker, `create` goes to `--tracker`, else
the `--parent`'s tracker, else the config's `default`. A parent or blocker must be in the same
tracker; the script refuses otherwise, so a split or a debt ticket stays in its epic's tracker.

`whoami` prints each tracker's status. Exit 0: every call goes through the script (JSON out).
Exit 3: a tracker has no credentials; calls for that tracker's ids go through its MCP (Linear
MCP, or the GitHub tools), the others through the script. Anything else: stop. Multi-line text
goes in a scratchpad file passed by path.

| Need | Script | Linear MCP |
| ---- | ------ | ---------- |
| Rank input, epic mode | `graph <scope> --order <id>,…` | `list_issues` + `get_issue(includeRelations)` per open issue |
| Rank input, workspace | `queue` | `list_issues(label, state: todo, assignee: null)` |
| One ticket or epic | `issue <id>` | `get_issue` + `list_comments` |
| State, assignee, labels, blockers | `update <id> --state S --assignee me\|none --add-label L --remove-label L --blocked-by <id>` | `save_issue` |
| Description | `update <id> --patch-file F` or `--description-file F` | `save_issue(patch)` |
| Comment | `comment <id> --body-file F` | `save_comment` |
| New ticket | `create --title T --description-file F [--tracker linear\|github] [--project P] [--parent <id>] [--blocked-by <id>]… [--label L]…` | `save_issue` |

`graph` walks every level below an epic. `github.mjs` uses `gh api` REST only, so it also works in cloud sessions where `gh issue` is
blocked.

## Epic PR

`node $LOOP/epic-pr.mjs <command> <epic-branch>` does every write to the epic PR, and each
command is safe to repeat. JSON input goes in a scratchpad file.

| Command | Use |
| ------- | --- |
| `status` | Returns `pr`, `state`, `draft`, `needsFinish`, `checks` (`{state, failing}`; null without `requiredChecks`) |
| `publish --data F` | `{title, overview, pr, tickets, landed}`: opens or refreshes the PR; with `landed`, comments on that ticket |
| `feedback` | Returns `open`, the comments to answer, and `ignored`, those of bots and people without write access: for the report, never to act on |
| `reply --data F` | `[{key, body}]` |
| `finish [--title T --body-file F] [--draft-reason R] [--gate red]` | Marks it ready, or keeps the draft and says why |

- `tickets`: every non-epic ticket in scope, in build order, as `{id, title, status, note,
  reference}`. `status` is `landed`, `in_progress`, `parked` (with a short `note`) or `waiting`;
  `reference` is the project's issue reference (Project facts) for it.
- `title` is the conventional summary of the epic and `overview` one or two sentences on why it
  exists. Both are used only when the PR is opened.
- `pr`: the epic PR's URL, once this run has seen it open.
- `landed`: `{id, title, gate, follow_ups, summary}`, from the implementer's return and the ids of
  the debt tickets you filed.

## 0. Preconditions

First prove that this machine can commit and push, before anything is claimed:

```bash
node $LOOP/preflight.mjs
```

It makes one commit in a throwaway repo with this project's git settings, signed when
`commit.gpgsign` is on, and runs `git push --dry-run` to `origin`, each with a 30-second limit.
Non-zero: claim nothing and stop. Tell the user which check failed (`commit` or `push`), its
`error` word for word, the signing `format` or the `remote`, and what to do about it (unlock or
start the signer, sign in to the remote again). Script missing: the project's loop is older than
this skill; stop and say to run the house-rules `sync`.

```bash
MAIN=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
git -C "$MAIN" fetch origin main && git -C "$MAIN" worktree prune
node $LOOP/agent-loop.mjs worktree sweep
```

Then the config's `doctor` and `cleanup` commands when set. Epic mode: `node
$LOOP/agent-loop.mjs epic open <epic-branch>` (exit 1 on divergence: stop). It also
needs `$LOOP/epic-pr.mjs`; missing: stop and say to run the house-rules `sync`. Workspace mode:
`node $LOOP/agent-merge.mjs main-health` (exit 7: stop). Both modes:
`gh api user` (fails: not signed in, stop; `gh auth status` can reject a token that works in
cloud sessions). Note which host tools the project's surfaces need (ticket-loop.md) and which
exist.

## The pass (repeat until a stop)

0. **Sync the epic PR** (epic mode).
   - `status`. This run saw the PR open and it is now `MERGED` or `CLOSED`: tell the user and stop.
   - `node $LOOP/agent-loop.mjs epic push <epic-branch>` takes in what a person pushed. A
     conflict: tell the user and stop.
   - Tickets have landed but `state` is null: `publish`.
   - PR open: `feedback`. When `open` is not empty, dispatch the implementer with `mode: review`,
     the epic worktree, those comments and the gate lines. Then `epic push`, then `reply` with its
     `replies`, in that order, so the commit links work. File its `debt` as in step 11.
   - `checks.state` is `red`: hand its `failing` to the same `mode: review` dispatch, or to one of
     its own when no comment is open, then `epic push`. Never wait for `pending`. Red again after
     that, with no `green` seen between: claim nothing more. Run steps 1 to 3 (again after a
     release), then go to Finish instead of step 4.
1. **Load.** The epic's order line once (`issue <epic>`), then the rank input. Epic mode adds
   `"epicBranch": "<branch>"` to it. MCP path: build `{mode, me, order, epicBranch, issues:
   [{id, title, status, labels, priority, assignee, hasChildren, blockedBy, branch, startedAt,
   lastCommentByLoop}]}`; `lastCommentByLoop` is whether a `blocked` issue's latest comment
   starts with `Parked by the ticket loop`.
2. **Rank.** Pipe it to `node $LOOP/agent-loop.mjs rank`: `claimable`, `waiting`, `stale`,
   `merged`. Hand back each `merged` (step 11). With no `stale` claim left, nothing is claimable
   on `rank` exit 2 or once every claimable ticket is skipped (steps 4 and 5): go to Finish.
3. **Release** each `stale` claim, also on exit 2: `todo`, assignee none, `Released` comment.
   Released any: back to 1.
4. **Triage** the first claimable not skipped, with its description, labels, mode, parked flag
   and host tools. `host_can_run` false: skip it for the run and report the missing tool.
5. **Refine or split** when `ready` is false, `too_big`, or a loop park: run `refine`
   (`too_big` goes to its split), as `autopilot`, with `--decide` when you have it; it never
   asks the user. `refined`: triage again. `split`: back to 1. `parked`: next claimable, and
   skip this one while `rank` lists it as `parked`; a person setting Todo ends that.
6. **Claim.** `inProgress`, assignee me, then `node $LOOP/agent-loop.mjs worktree add <id>
   <branch> --base <epic-branch>` (workspace mode: no `--base`). Non-zero: park with the output
   and stop the run. Epic PR open: `publish` without `landed`, so it shows what is in progress.
7. **Implement.** Dispatch the implementer (`model: <tier>`, `mode: ticket`, or `pr` in
   workspace mode) with worktree, branch, base, id, title, description, surfaces and their gate
   lines and skills from ticket-loop.md, and with `mode: ticket` whether the config lists
   `requiredChecks` (the PR runs the full gate). It returns `{outcome, commit, pr, summary, questions,
   split, debt, gate, attempts, error}`. `stuck`: go to "When a commit or push fails
   mid-run". `too_big`: hand `split` to the refine skill, `worktree remove <id>`, back to 0.
8. **Research** when it returned `parked`, as
   [`deciding.md`](../../shared/references/deciding.md) says: one `meadow` per researchable
   question, in one message. With `--decide` and every question passing its rule: one `Decided`
   comment, then the implementer once more in the same worktree with `decisions` (question,
   choice, reason, link), and on from its new return. Otherwise park (step 11) with her
   comparisons.
9. **Spec check.** On `shipped`, before Land, `melfi` compares the ticket's diff with the ticket
   (workspace mode: its PR is open and not yet merged), as
   [`spec-check.md`](references/spec-check.md) says. Findings still open after a fix round park it.
10. **Land.**
    - Epic mode: `node $LOOP/agent-loop.mjs epic merge <id> "<commit>" --into <epic-branch>`.
      Exit 3 (epic moved): one round with the implementer, "rebase onto <epic-branch>", then
      merge again. Then `epic push`, file its `debt` (step 11), and `publish` with `landed`.
      `publish` exits 3 when the PR was merged or closed: hand back, tell the user and stop. Any
      other `publish` failure does not hold up the work: send the same data in the next pass.
    - Workspace mode with `--auto-merge`: `node $LOOP/agent-merge.mjs merge <pr>`. Exit 4: one
      fix round, merge again; still red, park with the PR. Exit 5 or 6: leave it open.
11. **Hand back.**
    - Landed: `inReview`; each `debt` item is a backlog ticket (search the title first); one
      `Merged` (epic mode) or `Shipped` comment. When `publish` just created the PR: one `Epic PR
      opened` comment on the epic.
    - Parked: `blocked`, remove the ready label, clear the assignee, one `Parked` comment, with
      the comparison for each researched question. Epic PR open: `publish` without `landed`.
    - Always: `worktree remove <id>` and a ledger line `<id> | outcome | sha or PR | model |
      attempts | researched, decided`. Back to 0.

## When a commit or push fails mid-run

An implementer returns `stuck`, or your own `epic merge` or a push fails (a conflict is
not this case): run
`node $LOOP/preflight.mjs`. It passes: the cause is something else; try the failed step once
more, then handle its error as that step says. It fails:

1. Tell the user now, not in the report: the check, its `error`, and which ticket waits.
2. Keep the ticket claimed and its worktree as it is, since the work in it may be uncommitted.
   Do not park it, run `worktree remove`, claim another ticket or dispatch an implementer.
3. Do the work that needs no commit: triage the other open tickets in scope, waiting ones
   included, and run `refine` on each that is not ready or too big (step 5, with its skip and
   its mode's limits).
4. Run the preflight again after each refined ticket, and every 15 minutes once none is left
   (a background `sleep 900`, never a tight loop).
5. It passes: finish the failed step first. For `stuck`, dispatch the implementer again in the
   same worktree and mode, with its `error` and "commit or push what is there, then go on".
   Then back to the pass.
6. Still failing 8 hours after the first failure: stop, and report the ticket, its worktree
   path and the `error`.

Never get past it by turning signing off (`--no-gpg-sign`, `commit.gpgsign=false`), or by
changing the key, the signer, the remote or its credentials. Those are the user's.

## Finish (epic mode)

When nothing is claimable (step 2) and a fresh `status` says `needsFinish` (step 0 has answered
the open comments):

1. Dispatch the implementer with `mode: finish`, the epic worktree, the branch, the PR, the
   merged and parked ticket ids, and every decision you made with `--decide`. It merges
   `origin/main`, runs the full gate and one review on the combined diff, and returns `{outcome,
   title, body, gate, questions, error}`. `stuck` goes the same way as for a ticket.
2. Green: `epic push`, `publish` without `landed`, then `finish` with its title and body.
   Tickets still parked, waiting, skipped or unclaimed: add `--draft-reason` naming them, and the
   PR stays a draft.
   A `note` in the result means GitHub refused the draft switch, as in cloud sessions: tell the
   user to mark it ready. One `Epic PR finished` comment on the epic.
3. Red after its fix round: push nothing, `finish --gate red --draft-reason "<gate>: <failure in
   one line>"`, and report it. Finish does not run again in this run.

Pushed: `node $LOOP/agent-loop.mjs epic close <epic-branch>` (a re-run reopens it from
`origin`), then the config's `cleanup`, and shut down any simulator or emulator you booted.
Never merge the epic PR. Comments left after Finish are answered by running the epic again, or
with `/pr`.

## Stop when

Nothing is claimable (after Finish); the epic PR was merged or closed; `--max N` tickets
dispatched; a precondition broke mid-run (signing and pushing have their own rule above); workspace mode only: `main-health`
exits 7, three shipped in review mode, or two parks in a row.

## Report

The ledger, the epic PR (ready, or a draft and why), review comments answered and
ignored, `waiting` with reasons, skipped tickets with the missing tool, parked tickets with their questions and `meadow`'s comparison for each, every decision
made with `--decide` (ticket, question, choice, link), and tickets created (splits and debt).
