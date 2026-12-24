---
name: impact
description: >-
  Review: Checks whether the current diff breaks a consumer of this repo: another service, a web or
  mobile app, a package user, a pipeline that uses its templates. Diffs the contract files the
  Consumers fact names (protos, routes or OpenAPI, exported types, package entry points, event and
  queue payloads, shared CI templates), searches each consumer checkout for what was removed or
  renamed, and plans expand/contract when it does. The standalone check before committing. Use
  when asked "does this break the app, the frontend or another service", "is this backward
  compatible", "who calls this endpoint or rpc", or "can I remove or rename this field, route or
  export". A full review of the diff, which runs this as its Contracts axis, is `/review`.
argument-hint: "[base branch or commit]"
---

A consumer ships on its own schedule, so a provider change that breaks it breaks production before
its fix lands. This skill answers one question for the diff against `<base>` (default: the default
branch): is every consumer still served? It reads this repo and the consumers' checkouts, changes
neither, and writes to no tracker. What a contract is and why expand/contract is the only safe
change: [`contracts.md`](../../shared/references/contracts.md).

## 1. Read the Consumers fact

From the **Consumers** Project fact (house rules §9) take, per consumer: how it calls, the files in
this repo that form the contract, and where its checkout is (a sibling folder unless the fact says
otherwise). No fact, or a consumer whose checkout is missing: say so and ask; never report OK for
something that was not checked. Note how old each checkout is
(`git -C <consumer> log -1 --format=%cr`), since a stale one hides callers.

## 2. Run the check

[`contract-check.py`](scripts/contract-check.py) `<base> --contract <glob> --consumer <dir>`, run
with `python3 -I` from this repo's checkout:

```bash
python3 -I scripts/contract-check.py main \
  --contract 'proto/**/*.proto' --contract 'src/**/*.controller.ts' --consumer ../web --consumer ../mobile
```

One `--contract` per glob or folder from the fact, one `--consumer` per checkout. It compares
`<base>` with the working tree, so uncommitted edits count.

| Exit | Verdict | Means |
| --- | --- | --- |
| 0 | OK | Contract files unchanged, or only additions |
| 1 | WARN | Something was removed, renamed or retyped, and no use was found in the checkouts given |
| 2 | BLOCK | A consumer uses what was removed, renamed or retyped: the script prints `repo/path:line` |
| 3 | none | The base, a contract glob or a consumer dir does not exist. Fix the fact (`/facts-check`); this is never a pass |

## 3. Read the findings

The script matches names, so check each one before reporting it:

| Finding | Check |
| --- | --- |
| BLOCK | Open the consumer line. A real call or read stays BLOCK; a comment, a test fixture or another thing with the same name drops to WARN, and say why |
| WARN | The search covers only the checkouts given and their current branch. Ask who else calls (partners, older app versions still in use) before calling it safe |
| A surface the script does not parse | Shared cache keys, queue names, token claims, signing keys: diff them by hand, per `contracts.md` |
| A route change | If the project keeps an API collection, its request changes in the same diff |

## 4. On BLOCK: plan expand/contract

Never fix a BLOCK by editing the consumer in the same change. Plan three steps and put them in the
ticket's plan file when there is one:

| Step | What | Done when |
| --- | --- | --- |
| Expand | Add the new shape beside the old one, mark the old one deprecated with the ticket that removes it | Released to production |
| Migrate | Each consumer switches, in its own repo and release. Draft the ticket text for its owner; filing it goes through `/ticket` after the user says go | Every consumer release without the old use is in production |
| Contract | Remove the old shape in a later release (a proto field's number and name become `reserved`) | The safe-removal marker holds |

Name the safe-removal marker: the consumer version or ticket that must be live, plus a way to see
that nobody still calls the old shape (a log or metric count at zero over a stated window).

## Report

One table, BLOCK first, then the verdict line the script printed:

| Verdict | Contract file:line | Change | Consumer use | Next step |
| --- | --- | --- | --- | --- |

Then: the consumers searched and each checkout's age, what was not checked, and for a BLOCK the
three-step plan. OK with nothing changed is one line.
