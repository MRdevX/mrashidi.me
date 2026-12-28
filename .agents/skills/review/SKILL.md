---
name: review
description: >-
  Review: Reviews the changes since a fixed point (commit, branch, tag, or merge-base) on Standards, Spec,
  Security and Contracts, verifies every finding, and for a teammate's PR builds a plain-words review doc
  and posts the review with its verdict. Also reviews related PRs together (a stack, a ticket
  split into parts, a backend + UI pair). Use when reviewing a PR or a list of PR links, a
  branch, work in progress before merging, a teammate's PR, or when asked to "review since X".
argument-hint: "<base branch, commit or PR>"
---

Review of the diff between `HEAD` and a fixed point the user supplies, in up to six passes:

- **Correctness** (the built-in `code-review` skill, where the repo has no auditor agents): does the change add a bug?
- **Standards** (`silvio`): does the code conform to the house rules, the accepted decision records and this repo's documented standards?
- **Spec** (`melfi`): does the code faithfully implement the originating issue / spec?
- **Security** (the scan always; `furio` when the diff touches a security surface): does the change introduce, reopen or expose a security defect? Triggers, the scan and the finding bar: [`security.md`](../../shared/references/security.md).
- **Contracts** (when the **Consumers** Project fact lists consumers): does the change break one of them? Run the project's own impact-check skill if it has one, by you (not a sub-agent); otherwise diff the contract files the fact names and read each consumer's call sites. `/impact <fixed point>` does that diff with its `contract-check.py` and prints a `VERDICT:` line.
- **Auditors** (when the repo ships its own auditor agents, e.g. logging, edge cases): their findings, judged by `paulie`.

The passes run in parallel, so they don't pollute each other's context, then this skill verifies and aggregates their findings.

## Modes

- **`self`** (your own branch or commit; the default when no PR number is given, and what `/handle`, `/build` and `/pr` use): steps 1 to 5. No review doc, nothing posted. Fix the confirmed findings that are in scope, re-run the gate, and write `Reviewed at: <HEAD sha>` into the plan's Status. A review already recorded for the current HEAD is not run again: say so and stop.
- **`pr`** (a teammate's PR number or URL): all steps, including the doc, the draft and posting. Read [`references/teammate-pr.md`](references/teammate-pr.md) before step 1: it holds steps 6 to 8, and step 4 uses its never-post list.
- **`group`** (two or more PRs): group them by stack and ticket, build the big picture first, then run the steps per PR with this session as coordinator: [`references/groups.md`](references/groups.md). Read `teammate-pr.md` first here too.
- **`calibrate <since>`**: no review. Score how past comments landed: [`references/calibration.md`](references/calibration.md).

Never push, merge, or approve without the user's approval ("Leaving the machine" in [`output.md`](../../shared/references/output.md)).

## Process

### 1. Pin the fixed point

Whatever the user said is the fixed point (a commit SHA, branch name, tag, `main`, `HEAD~5`, etc.). If they didn't specify one, ask for it.

**Teammate PR** (`#1234` or a PR URL): `gh pr view <n> --json headRefName,baseRefName,author,title,body`, then `git fetch origin <head> <base>` and `git worktree add <scratchpad>/pr-<n> origin/<head>`, and review inside that worktree with `origin/<base>` as the fixed point. Never switch the user's checkout. Read the PR body and existing review comments first so you do not repeat them. If the user already reviewed this PR and it has new commits since, this is a re-review: go to step 8. Remove the worktree when done (`git worktree remove`). For a PR that is already merged, `origin/<base>` contains the change, so the fixed point is `git merge-base origin/<base> <head>`; pass that same SHA to the Contracts pass.

**`dry-run`** in the arguments: follow "Dry-run" in [`review-eval.md`](../../shared/references/review-eval.md).

Capture the diff command once: `git diff <fixed-point>...HEAD` (three-dot, so the comparison is against the merge-base). Also note the list of commits via `git log <fixed-point>..HEAD --oneline`.

Before going further, confirm the fixed point resolves (`git rev-parse <fixed-point>`) and the diff is non-empty. A bad ref or empty diff should fail here, not inside two parallel sub-agents.

### 2. Identify the spec source

Look for the originating spec, in this order:

1. A ticket key (per the **Tracker** and **Issue reference** Project facts) in the branch name, commit subjects or PR body: fetch it with [`ticket-context.sh`](../../shared/scripts/ticket-context.sh) `<key> <scratchdir>` and treat the acceptance criteria as the spec. A linked GitHub issue counts too.
2. A path the user passed as an argument.
3. The ticket's plan, at the path [`plan-path.sh`](../../shared/scripts/plan-path.sh) `<key>` prints, when it exists: it carries the agreed decisions and the criterion-to-proof table, so review against both.
4. If nothing is found, or the key is a placeholder for "no ticket", there is no spec: skip the Spec pass and say so in the report. Ask the user only when a real ticket key exists but its criteria can't be fetched.

### 3. Standards, Spec, Security, auditors: in parallel

Run [`diff-facts.sh`](../../shared/scripts/diff-facts.sh) `<fixed-point>` in the reviewed checkout and start the reviewers its last line names (`standards` is `silvio`, `spec` is `melfi`, `security` is `furio`, `contracts` is the Contracts pass; `none` means no agents, only the scan), with the exceptions each bullet below keeps. Dispatch in one message. Every agent gets the diff command, the commit list, and the repo path; none sees this chat. An auditor that cannot run git (Read, Grep and Glob only) gets the diff saved to a scratch file instead.

- **Correctness** (repos without auditor agents; where auditors exist, replays showed its findings all duplicated theirs): while the agents work, invoke the built-in `code-review` skill at `high` with the same range as its target and follow it. It runs in your turn and reports through its own findings card; its findings then join step 4 like any other pass's.
- **`silvio`**: it collects the house rules, accepted decision records, `AGENTS.md`, `CLAUDE.md`, `CLAUDE.local.md`, matching `.claude/rules/`, [`reviewer-lessons.md`](../../shared/references/reviewer-lessons.md), any review checklist and the smell baseline itself. Ask it to apply the house checks below to every changed file.
- **`melfi`**: add the ticket file path and the plan path from step 2, and, when the **Guarantees** Project fact is set, the guides it names. Skip it when there is no spec and say so in the report.
- **Security**: first run [`sec-scan.sh`](../../shared/scripts/sec-scan.sh) `<fixed-point>` in the reviewed checkout (in `pr` mode the scratch worktree), with `SEC_SCAN_SEMGREP_CONFIG` set from the **Security scan** Project fact when there is one. Then, when `reviewers` names `security`, the scan reported anything, or the diff touches a surface in `security.md`'s trigger table that no file name shows, launch **`furio`** with the scan output. It reads the repo's own security auditor file as its checklist, so that auditor is not launched as well. No trigger and a clean scan: no `furio`, and the report says "Security: scan clean, no security surface touched" with the tools that were skipped.
- **Auditors** (repos that ship them): a logging auditor when the diff touches logging; an edge-case auditor when tests changed. Launch them with no `model`, so they run on what their files pin. They find; `paulie` judges.

The **Contracts** pass runs by you while they work, when `reviewers` names `contracts`; a `contracts: unknown` line that says the fact names no paths means decide it from the **Consumers** fact yourself.

House checks (from the house rules; `silvio` applies them alongside the repo's own standards, except the Security row, which is `furio`'s):

| Check | Fails when |
| ----- | ---------- |
| Decisions | It contradicts an accepted record without superseding it |
| Slices and layers | Domain imports framework code; a slice reaches into another's internals; validation outside the boundary |
| Simplicity | Speculative options or abstractions; one-caller indirection; duplicated knowledge |
| Comments | Any added comment fails the bar in `omerta` |
| Dead code | Unused exports, files, deps, or commented-out code added or left in touched files |
| Framework use | An API that is deprecated or off-convention for the pinned version |
| Security | An entry point without authorization; request input reaching a query, shell, path or URL unchecked; data about a person, a token or a signed URL in logs, errors or payloads; a control removed or defaulting to off (`security.md`) |
| Tests | New behaviour has no test, or tests assert implementation details |
| Hygiene | Cleanup mixed into a behaviour commit; a commit message that is not a single conventional line, has a body or trailers, or carries agent attribution |
| PR body | Not the `pr` format or the project's PR template; endpoints, breaking changes, or the project's issue references missing |

**Paired PRs** (backend + UI on one ticket): review them together, and test the contract between them for real, not by reading types. Run the consumer's own HTTP client (for example `node -e` with its axios `getUri`) against the producer's parser: axios 1.x sends an array as `queue[]=x`, Express 5's default parser keeps the literal `queue[]` key, and a `whitelist: true` validation pipe drops it silently. Note when tests on both sides miss it (supertest sends `queue=x`, the UI spec mocks the call). Check the other PR out with `git worktree add` in the scratchpad, never by switching the user's checkout, and remove the worktree and branch afterwards. More than two PRs, or a stack: [`references/groups.md`](references/groups.md).

### 4. Triage, then verify

Verification is the expensive step (in a measured replay, 24 of 28 agent runs, half of them on nits), so cut first:

1. Merge duplicates across passes into one finding.
2. Set aside what will never be acted on: in `pr` and `group` mode everything on step 7's never-post list, in `self` mode anything out of the diff's scope. Nits and `SMELL` findings are listed in the chat report as "not verified" and go no further. A `JUDGEMENT` finding about behaviour is a normal finding and gets verified (a rule that set those aside once cut a comment that was really posted).
3. Group what is left by file and send one `paulie` call per file, with all of that file's findings, their cited lines and the fixed point; at most 10 calls per message. It returns one verdict per claim. A finding that spans files goes with the file where the fix belongs.

The skeptic checks callers across the repo and the consumers, the base branch, existing tests, route prefixes and library source. REFUTED findings are dropped. UNPROVEN ones are either checked by you or kept as questions, never as statements. A risk older than the PR is reported as pre-existing, not as a finding on it.

4. **Runtime claims need runtime evidence.** Code proves what the code does, not how often it happens, how many rows or jobs it hits, what a payload holds, what production does, or which call raised an error. For every kept finding whose wording rests on one of those, send one `harris` call (error tracker, then logs, then history), in parallel with the skeptic calls, or reproduce it locally. If it's proven, state the fact and link the source. If it isn't, cut the runtime part and keep the code fact. When the runtime part is the whole point, it becomes the one Question ("I checked X and couldn't tell Y"); otherwise drop it. A guess the author can't check is worse than saying nothing.

### 5. Aggregate

Present the verified findings as the findings table in [`output.md`](../../shared/references/output.md): one table grouped by axis (Contracts, Security, Correctness, Standards, Spec, Auditors), each row with where, the problem, the fix and how it was verified. A Contracts BLOCK goes first: it means the change cannot merge as written. Do **not** rerank across axes: the passes are deliberately separate (see _Why separate passes_). Choosing what to post across them happens in step 7.

End with one line: the count per axis.

This table is for the user in chat. The author only sees the trimmed review from step 7.

### 6 to 8. A teammate's PR only

In `self` mode the review ends after step 5: fix, re-run the gate, record `Reviewed at`. In `pr` and `group` mode go on with the review doc (step 6), drafting and posting (step 7) and re-reviews (step 8): [`references/teammate-pr.md`](references/teammate-pr.md).

## Why separate passes

A change can pass one pass and fail another:

- Code that follows every standard but implements the wrong thing → **Standards pass, Spec fail.**
- Code that does exactly what the issue asked but breaks the project's conventions → **Spec pass, Standards fail.**

Reporting them separately in chat stops one pass from masking another. What gets posted is then picked across all of them and ranked by label (step 7).
