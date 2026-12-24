---
name: debug
description: >-
  Debug: Evidence loop for a production or staging problem - a bug, an error-tracker alert, a failing
  flow. Pulls the ticket and what is deployed, then iterates hypothesis → cheapest
  evidence (error tracker, logs, code) → confirmed or refuted until a cause is pinned to code or
  config. Use when the user asks to investigate, debug, find out why, check an alert or error, or
  says something is broken. Verifying a deployed ticket is `/verify`.
argument-hint: "<ticket> | <error-tracker issue> | <symptom>"
---

The goal is a cause you can point at - a line of code, a config value, a missing deploy - backed by evidence the user can re-check. A plausible story is not a result.

Where to look comes from the Project facts: **Error tracker**, **Logs**, **Environments**, **Tracker**. No fact for a source means skip that source and say so.

## Ground first

When there is a ticket, run `/ticket` steps 1 to 3: what was asked, what was written, what is live. Step 3 decides which environment can show the problem at all; investigating an environment that does not run the code wastes the run. Without a ticket, establish the same three things from the symptom: which service, which environment, which release.

Then resolve every service the symptom or the diff touches, when the project has a **Service map** fact: [`facts-route.sh`](../../shared/scripts/facts-route.sh) `<service or path>` prints where it runs, its log source and its error-tracker instance. Services of one product can sit in different clusters or clouds, and a query against the wrong source returns nothing and looks like health. A service the map has no row for goes in the report as "not in the service map"; do not guess its source.

## Reproduce and look for prior work

**One check that shows the problem.** Before ranking causes, find a check you can repeat that fails on the exact symptom reported, not on something near it: a test, a request, a script, or for a problem that only shows on an environment, the log or error-tracker query that returns it. Run it once and see it fail. Enter where the symptom was seen; a check that calls one suspect function proves that line is wrong, not that it caused the report, so mark it partial. It tests the hypotheses now and proves the fix later, so write it at the top of the ledger. For an intermittent problem, repeat it for a failure rate and compare the runs that pass with the ones that fail. For a slow one, it is a measurement. Never exercise an environment the **Environments** fact marks read-only. When no such check can be built, write down what is missing and go on with the evidence there is.

**Prior work.** Search the tracker and the PRs, open and merged, for the symptom, the error text and the area (`gh pr list --state all --search "<error text>"`). An open PR that already fixes it goes to the user before any more digging. A merged PR that tried the same fix while the problem stayed is evidence against that cause: give it a ledger row.

## The loop

Keep a ledger in the ticket's plan file under `## Investigation` (the path [`plan-path.sh`](../../shared/scripts/plan-path.sh) `<ticket>` prints, in the main checkout; gitignored; create the file if needed, or use the scratchpad when there is no ticket). One row per hypothesis: the claim, the evidence that would confirm or refute it, what the evidence showed, verdict.

Each round: list the competing hypotheses (at least two when the cause is not obvious, including the boring ones: not deployed, wrong error-tracker project, missing instrumentation), and dispatch one `harris` per hypothesis in one message, briefed with service, its service-map row, environment, release, time window and what is already ruled out. Record each return in the ledger, then repeat with what is still open. You keep the ledger and the judgement. Cheapest evidence first:

1. **Error tracker**: the instance and project the service's row names ([`error-tracker.md`](../../shared/references/error-tracker.md)); a service without one skips this step. Release and environment tags tell you whether the failing build is the one you think.
2. **Logs**: the source the service's row names; query recipes, fields, and the access rules are in [`logs.md`](../../shared/references/logs.md). Every environment the **Environments** fact allows reading, no confirmation needed. An error-tracker event's trace id joins straight to the logs.
3. **Code and history**: the code path for the failing request, `git log -S` for when the behaviour changed, the PR that changed it.

After three refuted hypotheses, do not add a fourth of the same kind. List what all three took for granted (this code runs, this config is loaded, this is the failing release), check each one, and start again from the one that was wrong.

Stop when one of these holds:
- a cause is tied to a specific line or config value, the evidence explains every symptom seen (not just the first one), and `paulie` returns CONFIRMED. Give it the full symptom list and the ledger rows of the ruled-out hypotheses, not only the cause and its evidence, and ask first for the strongest alternative cause that explains the same symptoms, then for its verdict on the proposed one;
- the next piece of evidence needs access the user does not have: name the permission, why it settles the question, and draft the access request text;
- only data or a reproduction you cannot get would settle it: name the account, input or environment that is missing and what it would decide.

A missing signal is ambiguous (no instrumentation, wrong error-tracker project or host, wrong log source for the service, broken delivery, code not deployed). Rule those out before concluding the code is at fault.

## Verify mode

`verify <ticket>` is `/verify <ticket>`; run that instead.

## Report

Use the phase report in [`output.md`](../../shared/references/output.md). **Result** is the cause (or "not found, here is what is ruled out"); **Proof** is the ledger rows that decided it, each with its link (error-tracker issue URL, logs query URL, PR or commit URL), after the one-row-per-agent table. A source or environment nobody could see (no log export, an unreachable tracker, past retention) is listed as not checked. With a confirmed cause, search for other code that makes the same mistake and list each place with its `path:line`, so the fix covers them all. **Your call** is the proposed next step: a fix plan for `/plan`, a ticket comment for `/ticket` step 5 (the "Investigation result" template in [`writing.md`](../../shared/references/writing.md), evidence in an expand), or the access request. When the case ends here with no fix to build, a lesson worth keeping is proposed as [`lessons.md`](../../shared/references/lessons.md) says; otherwise `/build` does that once the fix is proven. Auth headers and tokens from logs never appear in the report.
