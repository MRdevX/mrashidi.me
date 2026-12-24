---
name: maintain
description: >-
  Build: Runs a maintenance pass on a repository: finds outdated dependencies, known advisories,
  secrets in the git history, stale runtime, action and image pins and gaps in update automation,
  groups them into fixes, and after a go has each fix made, proven by the gate and opened as a
  draft PR. Never merges, never dismisses an alert, never rotates or prints a secret. Use when
  asked to upgrade or update dependencies, do dependency or security maintenance, sweep the repo
  for vulnerabilities or leaked secrets, bump the runtime or pinned actions, or clean up a
  committed secret. Triage of the host's open alerts alone is `/alerts`; a security review of a
  diff is `/review`.
argument-hint: "[deps|security|secrets|pins] [owner/repo ...] [fix]"
---

The deliverable is one table of fix groups with a decision each, then one draft PR per group the
user said go to. You lead: survey, group, decide, brief, check, report. `bobby` (maintainer) makes
each fix in its own worktree and `furio` (security) reads its diff, so nobody grades their own
work. Reading is free; a branch, a commit or a PR waits for the go, or for `fix` in the argument.
Merging, dismissing an alert, rotating a secret and changing a repository setting are the user's.

Groups, version rules, proofs, the secret rules and the never list:
[`maintenance.md`](../../shared/references/maintenance.md). Read it first. Chat output:
[`output.md`](../../shared/references/output.md).

## 1. Scope

| Argument | Looks at |
| --- | --- |
| none | everything in step 2 |
| `deps` | outdated dependencies and advisories |
| `security` | advisories, open alerts, workflows, automation and settings |
| `secrets` | the history scan and secret-scanning alerts |
| `pins` | the runtime, action SHAs and image digests |

Per repo named, or the current one. Read its Project facts: **Gate**, **Security**, **Security
scan**, **Worktrees**, **Cleanup**, and any stated version policy. No **Gate** fact: say so and
stop before step 5, since a bump cannot be proven without one.

## 2. Survey

Run these in one message, on the default branch as fetched (`git fetch origin`), never on a
feature branch:

- [`sec-scan.sh`](../../shared/scripts/sec-scan.sh) `--all`, with `SEC_SCAN_SEMGREP_CONFIG` from
  the **Security scan** fact: advisories in every lockfile, secrets in the history, workflow
  findings.
- The outdated listing for each manifest found, from the table in
  [`maintenance.md`](../../shared/references/maintenance.md).
- The pins: read each and compare with the newest LTS or release.
- The automation and settings checks of the same file.
- Open alerts on the host: `/alerts` steps 1 to 3, which returns them grouped and decided.

Keep per item: what, where (manifest or `path:line`), current, target, severity, age, link. A
scan hit is a lead: read it against the code before it becomes a group, as
[`security.md`](../../shared/references/security.md) says. A secret hit keeps type, file, line
and commit only; the value never reaches the chat.

## 3. Group and decide

Fold the items into fix groups by the "Fix groups" table, then decide each:

| Decision | When |
| --- | --- |
| fix | a patched or newer version exists and the version rules allow it; a real finding with a clear control |
| wait | the only newer version is under 7 days old and closes no advisory; a bot PR already does it (link it) |
| propose dismiss | the vulnerable path is not used or does not ship, with the reason written out |
| needs a human | no patched version, a major that changes what users see, any secret (rotation), any repository setting |

Before a `major` goes in the table as fix, read its upgrade guide; when the choice turns on
facts outside the repo (stay, upgrade, replace the package), start `meadow` (investigator) on it.

## 4. Plan and stop

Show the table of the Report, in the order of
[`maintenance.md`](../../shared/references/maintenance.md), with what was not checked under it.
Then stop for the go, unless the argument has `fix`. The user may pick groups by number.

## 5. Fix

Per group with a go, one at a time per repo, repos side by side:

1. A worktree from the default branch with the **Worktrees** fact's command, default
   [`worktree.sh`](../../shared/scripts/worktree.sh) `new <repo> <branch>`. Branch by the
   project's convention, else `chore/deps-<package-or-kind>`, `fix/deps-<package>` for
   `security`, `fix/security-<slug>` for `code` and `secret`.
2. Start `bobby` with the worktree, branch, base, the group as the table has it, the alerts or
   advisory ids it closes, and the **Gate**, **Security** and **Security scan** facts.
3. Read its return. No `Outcome:` first line, or a last line `Incomplete: ran out of turns`, is
   `incomplete`, never fixed. `needs a human` and `stuck` go to the Report with their lines; the
   worktree is removed when it holds no commit.

## 6. Check

For each `fixed` group:

- Confirm the commit, not the claim: `git -C <worktree> log <base>..HEAD --oneline`, and
  `git diff <base>...HEAD --stat` touches only what the group names.
- Start `furio` on `git diff <base>...HEAD` with the scan lines from the return. A lockfile, a
  workflow and a secret are all security surfaces. Send each finding to `paulie` (skeptic); a
  confirmed one goes back to `bobby` once, in the same worktree.
- A `secret` group: check the value is gone from the working tree by running the scan again,
  never by searching for it.

## 7. Draft PRs

One draft PR per group through `/pr`, which shows the body and asks before anything leaves the
machine. The body's Overview carries the group, the versions, the alerts it closes by number and
the proof lines; "How to test" is the gate command. No merge, no auto-merge. A PR that writes a
lockfile another open PR writes says so, and which one should merge first.

## Report

| # | Group | Kind | Items | Severity | Decision | Proof or reason | PR |
| --- | --- | --- | --- | --- | --- | --- | --- |

Then, each only when it has something:

- **Agents:** the table of [`output.md`](../../shared/references/output.md), one row per run.
- **Waits for you:** secrets to rotate (type, `path:line`, alert link), dismissals with the
  reason to paste, settings to switch on, questions from `needs a human`.
- **Not checked:** tools not installed, alert types the token cannot read, ranges not read.
- **Left as is:** worktrees kept and why.

Ids, counts, versions and paths only. Never a secret, never a field about a person.
