---
name: mr-review
description: >-
  Reviews the changes since a fixed point (commit, branch, tag, or merge-base) on Standards, Spec,
  Security and Contracts, verifies every finding, and for a teammate's PR builds a plain-words review doc
  and posts the review with its verdict. Also reviews related PRs together (a stack, a ticket
  split into parts, a backend + UI pair). Use when reviewing a PR or a list of PR links, a
  branch, work in progress before merging, a teammate's PR, or when asked to "review since X".
---

Review of the diff between `HEAD` and a fixed point the user supplies, in up to six passes:

- **Correctness** (the built-in `code-review` skill, where the repo has no auditor agents): does the change add a bug?
- **Standards** (`mr-standards`): does the code conform to the house rules, the accepted decision records and this repo's documented standards?
- **Spec** (`mr-spec`): does the code faithfully implement the originating issue / spec?
- **Security** (the scan always; `mr-sec` when the diff touches a security surface): does the change introduce, reopen or expose a security defect? Triggers, the scan and the finding bar: [`security.md`](../../shared/references/security.md).
- **Contracts** (when the **Consumers** Project fact lists consumers): does the change break one of them? Run the project's own impact-check skill if it has one, by you (not a sub-agent); otherwise diff the contract files the fact names and read each consumer's call sites.
- **Auditors** (when the repo ships its own auditor agents, e.g. logging, edge cases): their findings, judged by `mr-skeptic`.

The passes run in parallel, so they don't pollute each other's context, then this skill verifies and aggregates their findings.

## Modes

- **`self`** (your own branch or commit; the default when no PR number is given, and what `/mr-work`, `/mr-build` and `/mr-pr` use): steps 1 to 5. No review doc, nothing posted. Fix the confirmed findings that are in scope, re-run the gate, and write `Reviewed at: <HEAD sha>` into the plan's Status. A review already recorded for the current HEAD is not run again: say so and stop.
- **`pr`** (a teammate's PR number or URL): all steps, including the doc, the draft and posting.
- **`group`** (two or more PRs): group them by stack and ticket, build the big picture first, then run the steps per PR with this session as coordinator: [`references/groups.md`](references/groups.md).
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

Dispatch in one message. Every agent gets the diff command, the commit list, and the repo path; none sees this chat. An auditor that cannot run git (Read, Grep and Glob only) gets the diff saved to a scratch file instead.

- **Correctness** (repos without auditor agents; where auditors exist, replays showed its findings all duplicated theirs): while the agents work, invoke the built-in `code-review` skill at `high` with the same range as its target and follow it. It runs in your turn and reports through its own findings card; its findings then join step 4 like any other pass's.
- **`mr-standards`**: it collects the house rules, accepted decision records, `AGENTS.md`, `CLAUDE.md`, `CLAUDE.local.md`, matching `.claude/rules/`, [`reviewer-lessons.md`](../../shared/references/reviewer-lessons.md), any review checklist and the smell baseline itself. Ask it to apply the house checks below to every changed file.
- **`mr-spec`**: add the ticket file path and the plan path from step 2. Skip it when there is no spec and say so in the report.
- **Security**: first run [`sec-scan.sh`](../../shared/scripts/sec-scan.sh) `<fixed-point>` in the reviewed checkout (in `pr` mode the scratch worktree), with `SEC_SCAN_SEMGREP_CONFIG` set from the **Security scan** Project fact when there is one. Then, when the diff touches a surface in `security.md`'s trigger table or the scan reported anything, launch **`mr-sec`** with the scan output. It reads the repo's own security auditor file as its checklist, so that auditor is not launched as well. No trigger and a clean scan: no `mr-sec`, and the report says "Security: scan clean, no security surface touched" with the tools that were skipped.
- **Auditors** (repos that ship them): a logging auditor when the diff touches logging; an edge-case auditor when tests changed. Launch them with no `model`, so they run on what their files pin. They find; `mr-skeptic` judges.

The **Contracts** pass runs by you while they work.

House checks (from the house rules; `mr-standards` applies them alongside the repo's own standards):

| Check | Fails when |
| ----- | ---------- |
| Decisions | It contradicts an accepted record without superseding it |
| Slices and layers | Domain imports framework code; a slice reaches into another's internals; validation outside the boundary |
| Simplicity | Speculative options or abstractions; one-caller indirection; duplicated knowledge |
| Comments | Any added comment fails the bar in `mr-comments` |
| Dead code | Unused exports, files, deps, or commented-out code added or left in touched files |
| Framework use | An API that is deprecated or off-convention for the pinned version |
| Security | An entry point without authorization; request input reaching a query, shell, path or URL unchecked; data about a person, a token or a signed URL in logs, errors or payloads; a control removed or defaulting to off (`security.md`) |
| Tests | New behaviour has no test, or tests assert implementation details |
| Hygiene | Cleanup mixed into a behaviour commit; a commit message that is not a single conventional line, has a body or trailers, or carries agent attribution |
| PR body | Not the `mr-pr` format or the project's PR template; endpoints, breaking changes, or the project's issue references missing |

**Paired PRs** (backend + UI on one ticket): review them together, and test the contract between them for real, not by reading types. Run the consumer's own HTTP client (for example `node -e` with its axios `getUri`) against the producer's parser: axios 1.x sends an array as `queue[]=x`, Express 5's default parser keeps the literal `queue[]` key, and a `whitelist: true` validation pipe drops it silently. Note when tests on both sides miss it (supertest sends `queue=x`, the UI spec mocks the call). Check the other PR out with `git worktree add` in the scratchpad, never by switching the user's checkout, and remove the worktree and branch afterwards. More than two PRs, or a stack: [`references/groups.md`](references/groups.md).

### 4. Triage, then verify

Verification is the expensive step (in a measured replay, 24 of 28 agent runs, half of them on nits), so cut first:

1. Merge duplicates across passes into one finding.
2. Set aside what will never be acted on: in `pr` mode everything on step 7's never-post list, in `self` mode anything out of the diff's scope. Nits and `SMELL` findings are listed in the chat report as "not verified" and go no further. A `JUDGEMENT` finding about behaviour is a normal finding and gets verified (a rule that set those aside once cut a comment that was really posted).
3. Group what is left by file and send one `mr-skeptic` call per file, with all of that file's findings, their cited lines and the fixed point; at most 10 calls per message. It returns one verdict per claim. A finding that spans files goes with the file where the fix belongs.

The skeptic checks callers across the repo and the consumers, the base branch, existing tests, route prefixes and library source. REFUTED findings are dropped. UNPROVEN ones are either checked by you or kept as questions, never as statements. A risk older than the PR is reported as pre-existing, not as a finding on it.

4. **Runtime claims need runtime evidence.** Code proves what the code does, not how often it happens, how many rows or jobs it hits, what a payload holds, what production does, or which call raised an error. For every kept finding whose wording rests on one of those, send one `mr-evidence` call (error tracker, then logs, then history), in parallel with the skeptic calls, or reproduce it locally. If it's proven, state the fact and link the source. If it isn't, cut the runtime part and keep the code fact. When the runtime part is the whole point, it becomes the one Question ("I checked X and couldn't tell Y"); otherwise drop it. A guess the author can't check is worse than saying nothing.

### 5. Aggregate

Present the verified findings as the findings table in [`output.md`](../../shared/references/output.md): one table grouped by axis (Contracts, Security, Standards, Spec, Auditors), each row with where, the problem, the fix and how it was verified. A Contracts BLOCK goes first: it means the change cannot merge as written. Do **not** rerank across axes: the passes are deliberately separate (see _Why separate passes_). Choosing what to post across them happens in step 7.

End with one line: the count per axis.

This table is for the user in chat. The author only sees the trimmed review from step 7.

### 6. Review doc (`pr` mode only)

In `self` mode the review ends after step 5: fix, re-run the gate, record `Reviewed at`. In `pr` mode, always and without asking: build a document (a Claude Doc when the docs connector is available: skeleton first, open it, then one section per call) so the user understands the whole PR and what will be posted before anything goes to GitHub.

Sections, in this order:

1. **In plain words**: what the PR does and why, in 3 to 5 sentences someone who never opened the code can follow (who is affected, what changes for them), then at least one visual: a flow or sequence diagram of the real mechanism, before and after when behaviour changes. Add a chart only when there are numbers worth comparing (lines per area, before/after counts). The reader should understand the change before seeing any finding.
2. **Summary**: the recommended verdict, then one table, ranked as in step 7: # · Blocker / Should fix / Suggestion / Question · one line · evidence (code, logs, error tracker, repro) · `file:line`.
3. **What the PR does**: each change as a numbered item, plus a diagram of the real mechanism it touches (call path, job lifecycle, where data lands). Mark what is new or changed.
4. **One section per comment that will post**: what goes wrong, the evidence and how sure (code read, logs, library source, alert config), the fix, a diagram or table whenever the point has a shape (which call to wrap, before/after of where data goes), and the draft comment quoted.
5. **Kept out of GitHub**: a table of the other verified findings (finding · why it matters · where).
6. **Sources**: PR, paired PR, library versions read, alert or deploy files.

In `group` mode this is one tab per PR, behind an Overview tab ([`references/groups.md`](references/groups.md)).

Diagrams follow [`visuals.md`](../../shared/references/visuals.md): real names from code you read, one idea each, and a screenshot read of each before moving on. Same safety rules: no personal or health data, payloads, tokens.

Keep the doc in step with the review. When wording or the verdict changes, update the summary and the quoted comments; after posting, the quotes become "Posted comment" and the summary carries the verdict and the review link.

### 7. Deliver the review

**Draft first, post second.** Show the full draft in chat (body, every comment, verdict) before the command that posts it, so the user approves the exact text ("Leaving the machine" in [`output.md`](../../shared/references/output.md)). Wording usually changes before findings do, and a posted comment is public.

**Verify before you claim.** A wrong claim in a review costs more trust than a missed finding. Only findings `mr-skeptic` returned CONFIRMED (or that you traced to the line yourself) get posted; anything softer is phrased as a question. A rewording drifts from the finding it came from (a draft once said all reply bodies were stored before the PR; only one provider's was), so once the wording is settled, run the accuracy gate in [`writing.md`](../../shared/references/writing.md) on the final text: every factual sentence against the head SHA, and each claim that changed since verification back to `mr-skeptic` (one call per claim, in parallel). REFUTED: fix or drop before the user sees it.

**Don't repeat the thread.** Drop anything already raised in an existing review comment. If you agree with one, say so in that thread (or react), not in a new comment.

**Rank every comment.** Each comment starts with exactly one bold label, so the author can see severity at a glance. Pick the label by the test, not by how strongly you feel about it. When two labels fit, take the lower one.

| Label | Test | Typical |
| --- | --- | --- |
| `**Blocker:**` | Merged as is, a user or operator hits a confirmed break | wrong result, error page, an action that reports success when it failed, a missed acceptance criterion, a broken consumer contract, data lost or corrupted, personal data exposed |
| `**Should fix:**` | A confirmed defect that is still safe to merge | silent failure, a crash on a rare path, code that doesn't do what the PR body says, a risky default |
| `**Suggestion:**` | No defect; better if changed, author's call | a simpler or cheaper way that the author would want to know about |
| `**Question:**` | A fact you checked for and couldn't settle, and the answer changes the label | an unproven data exposure, a behaviour that may be intended. At most one per PR. Say what you checked. Never a fix dressed up as a question |

Order the comments in `review.json` and the doc's summary by label, then by who gets hurt (users before operators before developers). Nits are never posted.

Never post, even when true: requests to split small unrelated changes into another PR, convention nits (import source, comment length, naming), "add tests for X" unless the missing test hides a real bug, "document this in the PR description", low-priority hardening (validation caps, error wording, log format; what is never "hardening" is listed in `security.md`), copy or grammar fixes. Aim for about four comments per PR; above six, re-check each against this list.

**Write it straight.** Respectful means about the code, never the person. It doesn't mean softened. Write as someone sure of the finding, because by now it's verified:

````markdown
**Should fix:** a queue that can't be cleaned is only logged and the job still completes, so the failure never reaches the error tracker.

```suggestion
      errorTracker.captureException(error);
```
````

1. **Label + what breaks, for whom**, in one or two sentences. Include the one number or line that proves it, but only if it's verified. When the cause sits outside the commented hunk, add a permalink on its own line (`https://github.com/<o>/<r>/blob/<head-sha>/<path>#L10-L14`) so GitHub renders the snippet.
2. **The fix, as an instruction**: "Skip the empty slots." A one-hunk change goes in a `suggestion` block the author can commit in one click (it replaces exactly the commented line range, so anchor the comment on those lines). A bigger fix is one sentence, not a code dump. Don't ask permission for a fix ("Could we…?", "Maybe…?", "Worth…"). Asking is for Questions only.
3. **The source only when it isn't the code**: a linked error-tracker issue or log query, or "Reproduced locally". Findings from reading the code carry no "from reading the code" line, because every posted statement is already verified. Longer proof goes in `<details><summary>How I checked</summary>…</details>`.

Leave out: thanks and praise, "something to be aware of", "not blocking" (the label already says so), restating the diff, guesses about how the author tested, hedges ("probably", "I think", "seems", "likely", "might"). If a sentence needs a hedge, it isn't verified: go back to step 4 or cut it. No rule-file citations. The same bug in a sibling file is "Same at line 120" or "Same in `x.ts`", not a second comment. GitHub syntax: [`writing.md`](../../shared/references/writing.md).

**Review body.** The inline comments carry the detail, so the body doesn't repeat them. It is one line with the verdict and the tally: `Approving: 2 suggestions.`, `Commenting: 2 should-fix, 1 question.` or `Requesting changes: 1 blocker, 1 should-fix.` When requesting changes, follow that line with a `> [!IMPORTANT]` alert listing each blocker in one line with `(file:line)`. Nothing else: no thanks, no list of suggestions. A point on a file the PR doesn't touch can't go inline, so it goes in the body as one labelled line. When paired PRs share a bug, the comment goes where the fix belongs and the other PR's body gets one line pointing there.

**Lint and preview.** Write the review to `review.json` (shape in [`review-posting.md`](../../shared/references/review-posting.md)), run [`draft-lint.py`](../../shared/scripts/draft-lint.py) `review.json`, and fix everything it flags before showing the draft.

**Verdict.**

- **Approve** only when nothing posted is a Blocker or Should fix: Suggestions and a Question at most.
- **Comment** when the worst label posted is Should fix. The author has fixes to make, but nothing blocks the merge.
- **Request changes** only with at least one real blocker in that PR's own code. A paired PR whose code is fine gets approved even when its partner has a blocker; its body points to the partner. Request changes on both only when the clean one can ship on its own and would expose the break (when the UI cannot work without the backend's endpoints, blocking it only adds noise).

Recommend it with the draft; it is part of what the user confirms.

**Post.** Submit the review with its verdict as `event` (`APPROVE`, `REQUEST_CHANGES` or `COMMENT`); the author sees it at once. Post as `PENDING` (no `event`) only when the user wants to submit it themselves. Then update the doc and remove the worktree. Mechanics and gotchas: [`review-posting.md`](../../shared/references/review-posting.md).

### 8. Re-review

When the author pushed after the user's review ("re-review #n", or step 1 found their earlier review):

1. The fixed point is the `commit_id` of the user's last review, not the base. Review only `<commit_id>..<head>`.
2. Pull their threads (GraphQL `reviewThreads`, query in [`review-posting.md`](../../shared/references/review-posting.md)) and give each unresolved one a row:

   | Thread | Status | Evidence |
   | --- | --- | --- |
   | Errors only logged (`clean.ts`) | Fixed / Not fixed / Answered / Disagreed | the commit or reply that decides it |

   **Fixed** means the problem is gone, not only that the line changed; check with `mr-skeptic` when that isn't obvious.
3. Draft the replies:
   - **Fixed**: reply "Fixed in <commit link>." and resolve the thread.
   - **Not fixed**: no new comment; it goes back into the review body list.
   - **Answered or Disagreed**: if the reason holds, one line accepting it ("Makes sense, leaving it."); if it doesn't, one reply with the evidence. Anything that decides the verdict goes to the user first.
4. New findings come only from the incremental diff, through steps 3 to 7.
5. Verdict: Approve once no Blocker or Should fix is left open, Comment while only Should fix is. Same rule as step 7: the user sees every reply, resolve and the verdict before anything posts.

Replying to reviewers on the user's own PRs is in [`pr-responding.md`](../../shared/references/pr-responding.md).

## Why separate passes

A change can pass one pass and fail another:

- Code that follows every standard but implements the wrong thing → **Standards pass, Spec fail.**
- Code that does exactly what the issue asked but breaks the project's conventions → **Spec pass, Standards fail.**

Reporting them separately in chat stops one pass from masking another. What gets posted is then picked across all of them and ranked by label (step 7).
