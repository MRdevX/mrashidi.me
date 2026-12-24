# Security pass

One place for when a change gets a security pass, what the scan runs, and what counts as a finding. `/plan`, `/build`, `/review` and the `furio` agent all point here.

The pass has two halves. The scan is deterministic and cheap, so it always runs. The read is an agent, so it runs when the diff touches a security surface.

## When the read runs (triggers)

The diff adds, changes or removes any of:

| Surface | Examples |
| --- | --- |
| Who may do what | login, tokens, sessions, guards, middleware, roles, permission or ownership checks, tenant scoping |
| Entry points | routes, controllers, RPC handlers, queue consumers, event handlers, webhooks, CLI or cron entry points |
| Untrusted input | request validation, parsing, deserialization, file upload, redirects, outbound URLs built from input |
| Data access | queries, raw SQL, filters or sort keys taken from a request, cache keys |
| Sensitive data | fields about a person, logging of request or user data, error bodies, queue or event payloads, exports, signed URLs |
| Crypto and secrets | hashing, encryption, key handling, random values used for security, config or env defaults |
| Supply chain and deploy | lockfiles, Dockerfiles, Helm, Terraform, CI workflows, permissions of a service account |

Removed code counts as much as added code: a deleted guard, check or validation is the most common way a control is lost. Docs, tests, copy and pure renames do not trigger the read.

[`diff-facts.sh`](../scripts/diff-facts.sh) `<base>` reads this table from file names (its `security_surface:` and `infra:` lines) and puts `security` in its `reviewers:` line. A file name does not show every surface (a query inside a service file), so a diff that touches one still gets the read when the script stayed quiet.

## The scan

[`sec-scan.sh`](../scripts/sec-scan.sh) `<base> [repo]` scans the changed files, committed or not, and prints one status line per tool:

| Tool | Runs when | Finds |
| --- | --- | --- |
| gitleaks | always | secrets in changed files, redacted |
| semgrep | rule files exist (the **Security scan** Project fact, passed as `SEC_SCAN_SEMGREP_CONFIG`, or the repo's `.semgrep.yml`) | patterns the project wrote rules for; local rule files only, metrics off |
| osv-scanner, or the package manager's audit | a lockfile changed | known advisories |
| actionlint, zizmor | a CI workflow changed | script injection, unpinned actions, dangerous triggers, wide permissions |

`sec-scan.sh --all [repo]` runs the same tools on every tracked file and on the git history, for a maintenance pass: [`maintenance.md`](maintenance.md).

A tool that is not installed, or that fails or finds nothing to scan, is skipped and named. Say which were skipped in the report: a skipped scan is not a clean scan.

Reading the result:

- A secret is never pasted into chat, a plan, a PR or a ticket. It is removed from the diff, and one that was ever pushed is rotated: tell the user.
- The scan reads whole files, so a hit can be older than the branch. Check it against the base (`git show <base>:<path>`) before calling it a finding on this change; an older one goes under "Noticed, not done".
- An advisory the base branch already has is pre-existing. One this diff brings in is fixed here: the smallest bump to a patched version.
- Scan hits are leads for the read, not findings. They go through the same bar below.

## What counts as a finding

A security finding is one of three kinds:

- **Introduced**: the new code is the defect.
- **Reopened**: the change removes, weakens or bypasses a control that still guards something reachable.
- **Exposed**: old weak code becomes reachable by a less trusted caller.

And it names all five:

1. **Who**: the attacker or the wrong party (anonymous, another user, another tenant, a lower role, a compromised service).
2. **Input**: what they control.
3. **Path**: from the entry point to the sink, each step with `file:line` at HEAD.
4. **Missing control**: the check that should be on that path and is not.
5. **Asset**: what they reach, change or learn.

A candidate that cannot name all five is not a finding. If one step cannot be read (it is inside a dependency or another service), it is a Question, never a statement. A control that would live outside the repo (a proxy, a gateway, an identity provider) is never assumed present or absent: it is a Question too.

A quiet result on a safe change is a correct result.

### Dropped, even when true

- Hardening with no reachable violation: missing headers, stricter validation caps, error wording, defence in depth.
- Paths only a trusted party can trigger, when the project treats that party as trusted.
- Tests, fixtures and dev tooling, unless they ship or hold a real secret.
- Checklist deviations with no concrete damage: "does not follow best practice" is not a finding.
- Denial of service by sheer volume, unless the change removes an existing limit.

### Never dropped as "hardening"

- A field about a person, a token, a credential or a signed URL written to logs, error bodies, URLs, analytics or an unencrypted queue payload.
- An entry point with no authentication or authorization, unless it is public on purpose and says so.
- An object fetched by an id from the request with no check that the caller may see it.
- A removed or loosened rate limit, audit log, signature check or validation.
- A security switch defaulting to off, or a fallback secret used when config is missing (fail open).

## Severity

Use the labels `/review` already has; security adds no scale of its own.

| Label | Security meaning |
| --- | --- |
| Blocker | A confirmed path to data about a person, to another party's data, to an action the caller may not take, or to code execution; a real secret in the diff |
| Should fix | A confirmed weakening that is not exploitable on its own today: a risky default, a control moved further from the boundary, an advisory this diff brings in |
| Question | A path with one unread step, or a control that would live outside the repo. Say what was checked |

If the damage cannot be stated in one sentence, the label is lower than it feels.

## Data protection

When a change starts collecting, storing, sending or sharing data about people in a new way (a new field, a new vendor or service, a new export, a new region), say so in the phase report as "needs data-protection sign-off before go-live". The **Data protection** Project fact names who signs off and how; without the fact, the line still goes to the user. This is a flag for a person, never a decision the review makes.

## Project specifics

A project adds its own checks without changing this file:

- the **Security** Project fact: the project's known edges (how routes are guarded, which helpers mask data, where secrets come from);
- a `THREAT-MODEL.md` or security standard in the repo;
- the repo's own security auditor agent, read by `furio` as a checklist.

When the code contradicts one of them, believe the code and report the difference.

The finding bar is adapted from the diff-review workflow of Cloudflare's [`security-audit`](https://github.com/cloudflare/security-audit-skill) skill (MIT; see [`NOTICE.md`](https://github.com/MRdevX/capo/blob/main/NOTICE.md)).
