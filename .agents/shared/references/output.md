# What the user sees in chat

The one place chat output is defined; every capo skill points here. The user reads each report to decide what to do next, so anything that would not change their next action is noise. Posts that leave the machine follow [`writing.md`](writing.md) instead.

## Phase end

```
**Result**: the outcome in one or two lines. Lead with the verdict, cause or status.
**Proof**: one line per claim, each with its path:line or link next to it. Mark what is unproven.
**Your call**: the one decision or next step. "None, continuing with <phase>" is a valid answer.
```

About 10 lines. Add a `Why` line only for a choice that was not obvious (the choice, the alternative rejected) and a `How` line only when the steps themselves are the news (a command the user must repeat, a step that was skipped). Passing gates, files read and tools used are not news.

Links go next to the claim they support, so there is no separate Sources list. A claim from outside the repo with no link is marked "from memory" or "unverified". Subagent links are passed through, never dropped.

Plain words, short sentences, no em dashes.

## After subagents ran

One table, so the user sees who ran and what each concluded without reading their reports. Each agent is shown with its role, the label its description starts with, so nobody has to remember who `melfi` is:

| Agent | Asked | Verdict | Deciding line |
| --- | --- | --- | --- |
| paulie (skeptic) | cause is the missing retry | CONFIRMED | `jobs/sync.ts:88` |
| harris (evidence) | 5xx on `/sync` since the rollout | none found | the logs query link |

An agent whose return ends in `Incomplete: ran out of turns`, or lacks its `Findings:` line, gets the verdict `incomplete` and what it did not check as its deciding line, never `none found`.

Full reports only when the user asks for one.

## Findings (reviews and gate checks)

One table, grouped by axis in a fixed order (Contracts, Security, Correctness, Standards, Spec, Auditors) and not reranked across axes, so one pass cannot crowd out another:

| Axis | Where | Problem | Fix | Verified |
| --- | --- | --- | --- | --- |

A Contracts BLOCK goes first. The Security rows name the scan tools that were skipped, since a skipped scan is not a clean one. Unverified nits follow as one line each under "Not verified". Then one line: the count per axis.

## Decisions

Question, recommendation, the strongest case against it, and whether it can be undone, in at most four lines, then AskUserQuestion. The options table from [`decisions.md`](decisions.md) is for three or more real options.

## Stops

Stop where the user's decision changes what happens next: the gates (G1 plan, G2 build), a decision, production impact. Anything else is a line in **Your call**, never a question: a fresh session, a diagram or page, a follow-up ticket.

## Leaving the machine

Show the exact draft (commit message, PR body, comment, review) and run the command in the same turn. The outbound-gate hook asks the user for that command, and its prompt is the approval, so asking in chat as well makes them approve the same thing twice. Wait for "go" in chat only when no hook will ask: the hook is not installed, the write goes through a tool it does not watch (an MCP server, a browser), or the branch is on its auto list.
