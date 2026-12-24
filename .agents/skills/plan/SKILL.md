---
name: plan
description: >-
  Plan: Plan a ticket (ABC-123) before any code is written - pull the ticket, read the code it touches,
  interview the user round by round until nothing is assumed, then write docs/plans/<ticket>.md. Use
  when the user wants to plan, scope, break down, or prepare a ticket for implementation.
argument-hint: "ABC-123"
---

A plan is done when every acceptance criterion has a proof and every change names the file it copies. Reach that by fetching facts yourself and putting only decisions to the user.

## 1. Facts from the ticket

Run the `ticket` skill's ticket-context step for `ABC-123` into a scratch folder ([`ticket-context.sh`](../../shared/scripts/ticket-context.sh) `ABC-123 <scratchdir>` for Jira; another tracker in the **Tracker** Project fact through its adapter in [`trackers/`](../../shared/references/trackers)).

Then the PR title search from `/ticket` step 2. Run [`shipped.sh`](../../shared/scripts/shipped.sh) only when the ticket follows up on shipped work.

Done when every acceptance criterion is a numbered line in your notes and every ticket or PR in `ABC-123.urls.txt` has been read.

## 2. Reconnaissance

Dispatch one Explore agent per touched area ("very thorough"), all in one message. Brief each with the ticket file path, the criteria it serves, the area, the instruction to read the repo's `AGENTS.md`, `CLAUDE.md`, `CLAUDE.local.md` and matching `.claude/rules/` first, and this return format, every claim with a `path:line`, no recommendations:

1. **Lands in**: package and slice or folder, with the reason.
2. **Pattern to copy**: the nearest existing file with the same shape and what to copy from it, or "new ground".
3. **Reuse**: helpers, types, guards and fixtures in the shared libraries, test utilities or the package that already cover part of the change. Re-implementing one of these is the most common mistake.
4. **Callers**: every caller of each function, route, RPC, entity or event the change will modify, and whether any consumer in the **Consumers** fact is involved.
5. **Tests**: existing unit and integration specs on this path and the fixture they use.
6. **Surprises**: anything that contradicts the brief or the docs. Facts only.

Spot-check one `path:line` from each report before relying on it.

Done when each criterion maps to at least one file path and one pattern example, or is marked "new ground".

## 3. Grilling

Run `/grill`. Seed the first frontier with whatever these leave open:

- What each criterion means at the edge (empty, duplicate, concurrent, wrong tenant).
- What happens on every failure path. Silent failure is never an option.
- Data shape: new column or table, migration, backfill, whether a DB value set needs a text column.
- Who owns authorization for the write.
- Security, when the change touches a surface in [`security.md`](../../shared/references/security.md): which trust boundary it crosses, who may call it and who must not, what data about people it reads, stores, logs or sends, and whether that is a new kind of collection, storage or sharing (the data-protection flag there).
- Feature flag, tenant or customer scope.
- Permanent feature or one-off backfill.
- Which test proves each criterion: unit spec, integration spec, end-to-end or API-collection flow.
- Rollout order across services, and whether a release of a shared package is needed.
- Consumers: does the change touch a contract file the **Consumers** fact lists (proto, gRPC handler, route, version, request/response class, signing keys, shared cache keys)? If so, which consumer code depends on it, and the expand/contract order with the consumer team's ticket ([`contracts.md`](../../shared/references/contracts.md)). Run the project's own impact-check skill on a spike if it has one and you are unsure.

Every question carries a recommendation. Facts are fetched, never asked. A decision that turns on facts outside the repo (a library's behaviour, a vendor's recommendation, a standard, a best practice) goes to `meadow` first, one call per decision, all in one message, briefed as [`deciding.md`](../../shared/references/deciding.md) says; her block becomes the decision block, links kept. Decisions with real trade-offs use [`decisions.md`](../../shared/references/decisions.md): the recommendation and the case against it, an options table when there are three or more, then AskUserQuestion. This is the only question format in a plan; the `/grill` rounds are for a standalone grilling.

Done when the frontier is empty and the user has said the understanding is shared.

## 4. Write the plan

Write the plan at the path [`plan-path.sh`](../../shared/scripts/plan-path.sh) `ABC-123` prints: the main checkout's `docs/plans/ABC-123.md` (gitignored), so every worktree sees the same file. A ticket has one plan, also when it changes several repos: from the workspace folder that holds them the script prints `<workspace>/docs/plans/ABC-123.md`, with `PLAN_ROOT` set `$PLAN_ROOT/ABC-123.md`, and a plan a sibling repo already has is printed instead of a second one.

```markdown
# ABC-123 <ticket summary>

## Status
- Phase: 3 Plan
- Gates green at: -
- Reviewed at: -
- Updated: <date>

| Repo | Branch | Worktree | PR | State |
| --- | --- | --- | --- | --- |
| api | - | - | - | planned |
One row per repo the ticket changes, in landing order (see "More than one repo").

## Goal
One paragraph: the visible behaviour after the change.

## Flow
Mermaid diagram of the changed flow when it crosses a service, gRPC or queue boundary or changes a data flow; omit otherwise ([`visuals.md`](../../shared/references/visuals.md)).

## Acceptance criteria to proof
| # | Criterion (quoted) | Proof (spec file, or command and expected result) |

## Decisions
One bullet per grilling decision: decision, why, alternative rejected.

## Changes
| File | Change | Pattern to copy |
Ordered by dependency. New files carry the slice they belong to. A plan that spans repos puts a `Repo` column first and groups the rows by repo in landing order; a one-repo plan has no such column.

## Test seams
Unit specs, integration specs, fixtures reused.

## Out of scope
What was deferred and why.

## Risks and open questions
Anything unresolved and who can answer it.

## Consumer impact
Consumer contracts touched, expand/contract steps, consumer-team ticket draft. "None" when nothing is touched.

## Security
Only when a security surface is touched: the entry points and who may call each, the control that enforces it (file to copy), data about people touched and where it may not go (logs, payloads, URLs), and "needs data-protection sign-off" when the change collects, stores or shares such data in a new way.

## Rollout
Migration order, flags, multi-service sequencing, release needed or not.

## Noticed, not done
Out-of-scope problems found while planning: where, what, why it matters, evidence.
```

Done when every criterion row has a proof and every Changes row names a pattern or says "new".

### More than one repo

A ticket that changes two or more repos (side by side in a workspace folder) still has one plan, and reconnaissance reads each repo's own `AGENTS.md`, facts and rules.

- **Order: producer before consumer.** The repo that defines a contract, schema, API, proto, package or shared CI template lands first, each consumer of it after. The **Consumers** fact of each repo says which is which; without one, the repo whose files the other imports, calls or generates from is the producer. Status rows, Changes rows and Rollout follow that order.
- **One PR per repo**, all linked to the same ticket. A consumer PR names the producer PR it needs, and Rollout says what the consumer waits for (producer merged, released or deployed).
- **Status row per repo.** `State` is one of `planned`, `building`, `gates green at <sha>`, `reviewed at <sha>`, `PR open`, `merged`. With one repo the `Gates green at` and `Reviewed at` lines hold the SHAs; with more, each row's State holds its own and those two lines are dropped.
- A consumer whose repo is not in the workspace, or belongs to another team, stays a consumer-team ticket under Consumer impact, not a row here.

## 5. Gate G1

In one message: `silvio` on the plan file, and one `paulie` per Decision that carries risk (contract, migration, auth, rollout), asked for the strongest case against it. Fold confirmed findings into the plan; put anything that changes a decision back to the user in the `decisions.md` format.

## 6. Hand off

Set Status to `Phase: 4 Build`, and end with the phase report in [`output.md`](../../shared/references/output.md): the plan path in **Result**, the decisions still open or `/build <plan path>` in **Your call**.
