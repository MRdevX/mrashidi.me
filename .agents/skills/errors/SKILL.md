---
name: errors
description: >-
  Debug: Triages production errors: pulls unresolved issues from every error-tracker instance the
  project names, and logs for services that have none, groups them by root cause, dedupes against
  open tracker issues, and drafts new issues and updates, which it files only when told to. Use when
  triaging production errors, asked what is broken in prod, or on a scheduled triage run.
argument-hint: "[file] (without it: drafts only, nothing is filed or commented)"
---

The deliverable is a triage table and drafts for the tracker. Nothing is written to the tracker
until the user says go, or the skill was started with `file`. Do not change code here; fixes go
through a ticket.

## 1. Sources

Read the Project facts and list the sources before querying anything:

- **Error tracker:** every instance the fact names (a project may have more than one, such as a
  hosted and a self-hosted one), with its org and projects. Instances, the CLI and reaching a
  self-hosted one: [`error-tracker.md`](../../shared/references/error-tracker.md).
- **Logs:** only for services the facts say report to no error tracker
  ([`logs.md`](../../shared/references/logs.md)).
- **Service map**, when the facts have such a row: it decides which instance or log source covers
  which service ([`facts-route.sh`](../../shared/scripts/facts-route.sh) `<service>` prints the row). Without it, the Error tracker fact decides. Neither fact: say so and stop.

## 2. Collect

Per instance and project: unresolved issues on production, last 7 days, sorted by events, top 20,
each with its id, events, users affected, first and last seen, release and top in-app frames. Per
log source: errors and 5xx in the same window, bounded and trimmed as `logs.md` says.

A source that cannot be reached (not connected, no login, VPN down, access denied) is **not
checked**: name it and the reason in the report, never count it as clean, and carry on.

## 3. Group

Group by root cause, not by message: the same frame in our code, the same failing dependency, or
the same upstream, across instances. Drop the noise the facts or the project docs name, plus what
you can name yourself (bots, browser extensions, cancelled requests), and list it separately. Rank
by users affected, then events.

## 4. Dedupe

Search open issues in the tracker of the **Tracker** fact, with the search of its adapter
([`jira.md`](../../shared/references/trackers/jira.md), [`linear.md`](../../shared/references/trackers/linear.md),
[`github.md`](../../shared/references/trackers/github.md)), for each group's error-tracker id, error type and top in-app frame. Also check recently closed ones: a closed match that recurs in a
newer release is a regression. No Tracker fact: every group is NEW and the drafts are the result.

## 5. Draft

One Markdown draft per action, in the session's scratch folder: a new issue for a NEW group worth
fixing ([`ticket-creating.md`](../../shared/references/ticket-creating.md), as a bug), a comment
with the new counts for an open match, a reopen comment for a regression. Wording and self-check:
[`writing.md`](../../shared/references/writing.md).

A draft carries ids, counts, releases, links and stack frames only. Never copy personal data from
an event: no names, e-mail addresses, message bodies or request bodies.

## 6. File

Show the report and stop. File only after the user says go (all, or the rows they name), or
straight away when the skill was started with `file`. Post through the adapter, read each new issue
back, and add its id to the table. Do not mark issues agent-ready; refinement does that.

## Report

One table: error group, events, first seen, release, existing ticket or NEW, proposed action (or
what was filed). Then the noise list, the sources not checked with the reason, and the draft paths.
Done when every group in the top 20 has a row.
