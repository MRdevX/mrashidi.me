# Reviewing a group of related PRs

Use when the user passes two or more PRs. A feature split across a stack (each PR based on the one before) and a paired UI PR is one change: reviewed one PR at a time, nobody sees the whole feature, findings flag "missing X" when X lands two PRs later, and a bug gets posted on the wrong PR. So this session acts as the **coordinator**: it builds the big picture and the doc, sends each PR's diff to its own subagents, then verifies and drafts in one place.

## G1. Resolve and group

For every PR, one call:

```bash
gh pr view <n> -R <owner>/<repo> --json number,title,body,baseRefName,headRefName,headRefOid,additions,deletions,changedFiles,author,state
```

- **Stack**: same repo, and one PR's `baseRefName` is another's `headRefName`. Chain them bottom (based on the default branch) to top; that is the merge order.
- **Paired**: the same ticket key (Issue reference fact) in another repo. Step 3's paired-PR rules apply.
- Anything else is its own group and gets a normal single-PR `pr` review after this one.

Show the groups before spending agents:

| Group | PRs in merge order | Repo | +/- · files |
| --- | --- | --- | --- |

## G2. Big picture first

Before any per-PR pass, once per group:

1. The spec (step 2) once: ticket, plan, acceptance criteria.
2. Every PR body, and the cumulative change at the top of the stack: `git diff --stat origin/<default>...origin/<top head>` plus the files that carry the core logic.
3. Write the **group brief** (about 15 lines, reused in every agent prompt): the feature in plain words, merge order, which PR introduces which piece, the end-to-end mechanism with real names, and what the ticket expects from the group as a whole.
4. Create the doc (G5) now: skeleton with the Overview tab and one tab per PR, and fill the Overview's plain-words story and diagrams first. The user can read the feature while the passes run.

## G3. Per-PR passes

Work bottom to top, at most 10 agents per message; send the next wave when it returns.

- **Range**: `origin/<its base>...origin/<its head>`. For a stacked PR the base is the parent PR's branch, so it never re-reviews the parent's code. One worktree per PR in the scratchpad (step 1's rule), removed at the end.
- **Per PR**: `silvio` and `melfi` as in step 3, the Security pass as in step 3 (the scan in that PR's worktree, `furio` when a security surface is touched), plus one `general-purpose` agent for Correctness: it runs the built-in `code-review` skill at `high` on that range and returns the findings and a five-line "what this PR does" with real names, for the PR's tab. This keeps several code reviews out of the coordinator's context.
- **Every prompt** carries the group brief and says: judge this PR's diff only; something that sibling PRs provide is not missing.
- **Small PRs** (under about 200 changed lines, or docs and scripts only): the coordinator reviews them inline, no agents.
- **Contracts**: once per group, by the coordinator, on the cumulative diff at the top of the stack (consumers see the end state), plus step 3's real-HTTP check between the paired PRs.

## G4. Triage and verify

Step 4, with three group rules:

- A finding belongs to the PR whose diff introduced the line. Post it there, even when a later PR is where you noticed it.
- Check the top of the stack before keeping a finding: fixed later in the stack means drop it, or one Question on the early PR when that PR can deploy on its own in the broken state.
- A missing acceptance criterion is judged against the whole group, not one PR.

`paulie` gets the PR's range and the top-of-stack head as well.

## G5. Doc

One Claude Doc per group (a Claude Doc when the connector is available, else an Artifact page). Tabs:

**Overview**, in this order:

1. **In plain words**: what the feature does and for whom, 3 to 5 sentences with no code terms.
2. **Merge order**: a diagram of the stack and the paired PR, each node with its number, title and recommended verdict.
3. **How it works**: one flow or sequence diagram of the end-to-end mechanism, new and changed parts marked, with a note on which PR adds each part.
4. **Size**: a chart of lines added and removed per PR, so the reviewer sees where the weight is.
5. **Verdicts**: PR · verdict · blockers · should-fix · suggestions · link.
6. **Across PRs**: risks that no single PR shows (an intermediate state that breaks if deployed alone, the contract check result, the group against the acceptance criteria).

**One tab per PR**: step 6's sections for that PR.

Diagram and safety rules: [`visuals.md`](../../../shared/references/visuals.md).

## G6. Deliver

GitHub has no group review, so each PR gets its own, built as in step 7 ([`teammate-pr.md`](teammate-pr.md), which also holds steps 6 and 8). Show all drafts together, in merge order, and let the user confirm per PR or all at once. Verdicts follow step 7: each PR on its own code. A blocker in a lower PR goes on that PR only; each child's body gets one line pointing to it. A re-review runs step 8 per PR, with the thread table in that PR's tab.
