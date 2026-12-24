---
name: incident
description: >-
  Debug: Writes an incident summary or post-mortem draft from an investigation that already
  happened: the Investigation ledger in the ticket's plan file, the error tracker, logs and deploy
  history. Summary, impact, a UTC timeline with a link per entry, root cause, detection, what was
  done, follow-up actions and open questions, blameless and without personal data. Drafts to a
  file and stops. Use when asked for an incident report, a post-mortem, an outage write-up, a
  root-cause summary for other people, or "write up what happened". Finding the cause is
  `/debug`; proving a fix is live is `/verify`.
argument-hint: "<ticket> | <ledger or notes file>"
---

The write-up is built from evidence that exists, never from memory: every number and every
timeline entry carries the link or the query it came from, and a gap is written as a gap. This
skill reads; it writes one draft file, and posts or files nothing.

## 1. Collect what was found

| Source | Where |
| --- | --- |
| The investigation | `## Investigation` in the ticket's plan file, at the path [`plan-path.sh`](../../shared/scripts/plan-path.sh) `<ticket>` prints, which `/debug` keeps; or the file passed |
| The ticket and its PRs | `/ticket` steps 1 to 3: what was reported, the fix PRs, what is deployed where |
| Where each service reports | the **Service map** row per service: [`facts-route.sh`](../../shared/scripts/facts-route.sh) `<service>` |
| Errors and logs | counts, first and last seen, releases: [`error-tracker.md`](../../shared/references/error-tracker.md), [`logs.md`](../../shared/references/logs.md), read-only, in the environments the **Environments** fact allows |
| Deploy history | release tags, deploy runs and their times |

No ledger and no confirmed cause: say so and offer `/debug` first. A write-up with a guessed
cause is worse than none.

## 2. Fill the gaps the ledger leaves

A ledger answers "why". A write-up also needs "when" and "how much": the first failing event, the
deploy that started it, when someone noticed and how, when the fix or rollback went live, the last
failing event, and the count of failed requests, jobs or affected accounts. Query for each one that
is missing; one that cannot be found goes under "Still unknown". All times in UTC.

## 3. Write the draft

Write `<ticket>-incident.md` beside the plan file (the scratchpad when there is no ticket):

| Section | Holds |
| --- | --- |
| Summary | Two sentences: what broke for whom, and why |
| Impact | Who or what was affected, for how long, with numbers and the source of each |
| Timeline (UTC) | One row per event: time, what happened, link (deploy run, error-tracker issue, logs query, PR) |
| Root cause | The line of code or the config value, with its link, and why it had that effect |
| Detection | What detected it and how long after the start; what should have detected it sooner |
| What was done | The mitigation and the fix, each with its PR or deploy and the time it went live |
| Follow-up actions | A table: action, owner role, ticket or NEW |
| Still unknown | Every question the evidence does not answer |

Rules for the text, with [`writing.md`](../../shared/references/writing.md) for the wording:

- **Blameless.** Roles, never names: "the on-call engineer", "the reviewer". Describe what the
  system allowed, not who did it.
- **No personal data.** Ids, counts, timestamps, releases and file paths only. No names, emails,
  message bodies, payloads, tokens or signed URLs from logs or error events.
- **A claim without a link** is marked "unverified".
- Follow-ups are things that would have prevented, detected or shortened this incident, each small
  enough to be one ticket.

## 4. Stop

Show the path and the summary. Posting the write-up to the ticket and filing the `NEW` follow-ups
happen through `/ticket`, after the user has read the draft and says go.

## Report

The phase report in [`output.md`](../../shared/references/output.md): **Result** is the two-sentence
summary and the draft's path; **Proof** is the root-cause link and the count of timeline entries
with and without a link; **Your call** is what to post where, and which follow-ups to file.
