---
name: alerts
description: >-
  Debug: Triages a repository's open security alerts: dependency (Dependabot), code-scanning and
  secret-scanning alerts. Groups them by the fix that closes them, decides fix, dismiss with a
  reason, or needs a human for each group, proves a dependency bump is safe, and drafts fix
  branches and draft PRs only after a go. Never dismisses an alert and never prints a secret. Use
  when asked about security alerts, vulnerabilities, CVEs, Dependabot or code-scanning findings,
  a leaked-secret alert, or whether a security bump is safe to merge. Routine upgrades and a
  whole maintenance pass are `/maintain`; errors users hit in production are `/errors`; a red
  build is `/ci`.
argument-hint: "[owner/repo ...] [fix]"
---

The deliverable is one table of alert groups with a decision each. Reading is free; everything
else waits: a fix branch or draft PR is made only after the user says go, or when the skill was
started with `fix`. Dismissing an alert is the user's click, never this skill's.

The project's **Security** fact says how entry points are guarded and where secrets come from, and
its **Security scan** fact names the local scan; both decide reachability in step 3. Scan tools and
the finding bar: [`security.md`](../../shared/references/security.md).

## 1. Collect

Per repo named in the argument, or the current repo (`gh repo view --json nameWithOwner`):

```bash
gh api "repos/<owner>/<repo>/dependabot/alerts?state=open&per_page=100" --paginate
gh api "repos/<owner>/<repo>/code-scanning/alerts?state=open&per_page=100" --paginate
gh api "repos/<owner>/<repo>/secret-scanning/alerts?state=open&per_page=100" --paginate \
  --jq '.[] | {number, secret_type, created_at, html_url}'
```

Keep per alert: number, severity, package and manifest or rule and `path:line`, patched version,
age, link. The secret-scanning call is filtered so the secret itself never reaches the session; do
not fetch an alert's locations with the secret in them. A 403 or 404 means that alert type is off
or the token lacks the scope: say "not checked", never "none". Another host: use its own listing
(GitLab's vulnerability findings, `osv-scanner` or the package manager's audit on the lockfile) and
keep the same fields.

## 2. Group by fix

One group per change that closes alerts: one bump of a direct dependency often closes several
alerts on packages it pulls in (`npm why`, `pnpm why`, `yarn why`, `pip show`, `go mod why`);
several code-scanning alerts of one rule in one function are one fix. Check open PRs first
(`gh pr list --search "<package>"`): a bot PR that already does the bump is the fix to review,
not a reason for a second branch.

## 3. Decide per group

| Question | Evidence | Leads to |
| --- | --- | --- |
| Is there a patched version? | the advisory's patched range | none: needs a human (replace, vendor a patch, or accept with a date to look again) |
| Is the vulnerable path used? | the advisory's affected function, grepped in the code; who can reach it, per the **Security** fact | not reachable: propose dismiss, with the reason written out |
| Does it ship? | dev or test only, not in the built artifact or image | dev-only: still bump when cheap, otherwise propose dismiss |
| Is a code-scanning alert real? | read the flagged path against the base branch: attacker, input, missing control | real: fix; a false positive: propose dismiss with the line that guards it |
| Is it a secret? | type, file, age only | always needs a human, step 5 |

## 4. Fix after a go

One `bobby` (maintainer) per group, in its own worktree, one at a time per repo, briefed with the
group, the alerts it closes and the project's **Gate**. It makes the smallest bump or fix and
returns the proofs of [`maintenance.md`](../../shared/references/maintenance.md): the version
range read, the lockfile diff, the gate, the scan, and the fixed version against each alert. A
return without its `Outcome:` line is incomplete, never fixed. Start `furio` (security) on each
fixed diff. Then one draft PR per group, named by the project's conventions, body from `/pr`, the
alerts it closes listed by number. No merge, no auto-merge.

## 5. Secret-scanning alerts

Report the secret type, the file and line, the alert's age and its link. Never print the secret or
any part of it, never test whether it still works, never resolve the alert. Tell the user: a
leaked secret is rotated by its owner, removing it from the code or the history does not make it
safe, and the project's incident process applies. Taking the value out of the working tree is a
`secret` group for `bobby`, by the "Secrets" rules of
[`maintenance.md`](../../shared/references/maintenance.md), and it comes after the rotation.

## Report

| Group | Alerts | Severity | Decision | Proof or reason | Next step |
| --- | --- | --- | --- | --- | --- |

Decision is fix, propose dismiss, or needs a human. Then: alert types and repos not checked, PRs
drafted with their links, and what waits for the user (dismissals, rotation). Ids, counts,
versions and paths only.
