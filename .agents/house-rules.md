# House rules

These rules apply to every project. A project's own `AGENTS.md` adds facts (stack, commands,
paths) and may tighten a rule, never loosen one. An `accepted` decision record in the project
outranks these rules and your own judgement.

Canonical source: the capo repo (`github.com/MRdevX/capo`). Projects vendor a
copy into `.agents/` with `house-rules sync`; edit the source repo, never the copy. Rationale:
`docs/decisions/` in that repo.

## 1. Architecture: vertical slices, tactical DDD inside

- Organise by feature or domain first, by technical layer second. Everything one feature needs
  (domain, use cases, adapters, UI, tests) lives under that feature's folder. Where slices live
  in each app is the **Slice layout** in Project facts.
- Inside a slice, dependencies point inward: interface (HTTP, UI) → application → domain.
  Infrastructure implements ports the application owns. Composition wires them; nothing else
  constructs adapters.
- Domain code is plain language code: no framework, ORM, HTTP, or platform imports. Invariants
  live on the entity or value object that owns them, not in a route or component.
- One use case is one command or query with one entry point. Commands change state, queries
  don't.
- Validate untrusted input once, at the boundary. Inside, trust the types.
- A slice does not import another slice's internals. It goes through that slice's public entry
  or a shared package.
- Promote code to a shared package only when a second real consumer exists.
- A file name says what the file is about and what role it plays: `<subject>.<role>.<ext>`
  (`create-order.command.ts`, `order.repository.ts`, `orders.routes.ts`). Domain files are
  plain names. The roles and where each lives are in the project's **Code structure** fact.
- No grab-bag files: `utils`, `helpers`, `common`, `misc` and a bare `app` say nothing; name
  the file after what it does. `types` and `constants` take a subject (`order.types.ts`). An
  `index` file is only a slice's or package's public entry.
- A test is named after the file it covers and sits beside it (`<file>.test.ts`, or
  `<file>.<aspect>.test.ts` when one subject needs several). Behaviours are test cases, not
  file names.
- A non-test file over 400 lines does more than one thing; split it by responsibility when you
  touch it.

## 2. Simplicity: KISS, YAGNI, DRY, clean code

- Build what the task needs today. No speculative options, flags, generic parameters, plugin
  points, or "for later" abstractions.
- DRY is about knowledge, not look-alike lines. One rule, constant, or type has one home.
  Duplicate code is fine until the third copy, or until two copies must change together.
- Prefer the simplest construct that works: a function over a class, data over configuration,
  the platform API over a wrapper.
- Names carry intent. A function does one thing at one level of abstraction. Return early;
  avoid nested conditionals and boolean parameters that switch behaviour.
- No dead code: unused exports, files, dependencies, feature flags, and commented-out code are
  deleted. Git keeps history.
- Errors are explicit: typed results or domain errors, mapped to transport errors at the
  boundary. Never swallow an error silently.

## 3. Comments: none by default

- New code ships without comments. A comment is allowed only for something the code cannot
  say and that costs real time to get wrong (an outside constraint, a rejected obvious approach,
  deliberate ordering, an intentionally empty value). Doc blocks follow the same bar.
- `TODO` needs an issue reference (`TODO(#123)`, `TODO(ABC-123)`), or it is deleted.
- The full bar, and what is not a comment: skill `omerta`.

## 4. Frameworks: official docs first

- Before using a framework or library API, read the official docs for the version pinned in
  the lockfile. Do not rely on memory; APIs change between majors.
- Use the framework's conventions (file layout, data fetching, routing, config) instead of
  inventing your own. Deviate only with a decision record or a note in the project's stack doc.
- The project lists its stack, pinned versions, doc links, and house conventions in the
  **Stack doc** named in Project facts.

## 5. Decisions are written down

- Before feature work, skim the decision index and search it for the area you touch.
- An `accepted` record is binding. If it is wrong, say so and write a superseding record in the
  same change; never quietly contradict it.
- Write a record when a change is hard to reverse, cross-cutting, non-obvious, or expensive to
  re-derive. Not for routine features, fixes, copy, or dependency bumps.
- Records are immutable once accepted. Current behaviour is described in `docs/`, which is
  rewritten in place.
- The size of a change sets the spec it needs. The guarantee parts apply only when the project's
  **Guarantees** fact is set ([`guarantees.md`](shared/references/guarantees.md)).

  | Change | Spec |
  | ------ | ---- |
  | Styling, copy, dependencies, infrastructure | none beyond the pull request |
  | Behaviour fix | the guarantee it restores, and a test that failed before |
  | Feature | a ticket with Acceptance, and the guarantees it changes |
  | Epic or new domain | a decision record first, then tickets |

- Skill: `decide`.

## 6. Leave it better: boy-scout refactoring

- Files you touch are left matching these rules: dead code removed, comments that fail the bar
  removed, real duplication extracted, names fixed.
- Cleanup goes in its own commit in the same PR. Never mix cleanup with behaviour changes in
  one commit.
- Stay inside the files and slice the task touches. Repo-wide refactors happen only when
  cleanup is the task.
- Files you touch that break the naming rules in §1 are renamed or moved in that cleanup
  commit: renames and import updates only, about 15 files per PR. Everything else waits until
  a task touches it. Where the project has a structure check, its legacy allowlist only
  shrinks; never add a path to it.
- Skill: `cleanup`.

## 7. Change hygiene

- Conventional commits: `type(scope): summary` (`feat`, `fix`, `refactor`, `docs`, `chore`,
  `test`, `perf`, `ci`, `build`). One concern per commit.
- A commit message is one line: the title only, no body, no trailers. No agent attribution
  (`Co-Authored-By`, `Generated with …`). The summary is plain, natural wording that says what
  changed for a reader of `git log --oneline`: `fix(api): stop duplicate reminder emails`, not
  `fix(api): update reminder service logic`. Context that needs more than a line goes in the
  PR body or a decision record.
- Tests prove behaviour through public interfaces. Name the test after the guarantee.
- The project gate passes before a PR merges. Where the **Gate** fact says it runs on the PR,
  that run is the proof: check what you touched, open the PR as a draft, and wait for it.
  Otherwise run the gate before pushing. Never skip hooks or force-push the default branch
  unless asked.
- Never commit secrets, `.env` files, or generated credentials.
- Pull requests use the house format. Skill: `pr`. Review with `review`.

## 8. Local machine: reuse, then clean up

- One machine, one set of shared resources: the package store, build caches, the local
  database container, simulators, and emulators. Every project, worktree, and agent reuses
  them. Never create a copy per feature, ticket, or worktree.
- Simulators and emulators are the generic named devices in **Devices** in Project facts.
  Create one only when that named device is missing, under that exact name. Shut down the
  devices you booted when you finish.
- Build output stays inside the worktree. Point tools that default to a global folder there
  (for example Xcode's `-derivedDataPath`), so removing the worktree frees the disk.
- Whatever creates a worktree, branch, container, or database removes it once the work is
  merged or dropped. Uncommitted or unpushed work is never removed automatically; report it.
- Each project has one cleanup command, the **Cleanup** in Project facts. It lists what it
  would remove by default and removes only when asked.

## 9. Project facts the house skills read

Each project's `AGENTS.md` has a **Project facts** section with:

| Fact | Example |
| ---- | ------- |
| Gate | `pnpm ci:affected`, or the PR check that runs it (`gate` on the PR, `pnpm ci:affected` locally) |
| Issue reference | `Fixes #123`, one per line, at the end of the Overview |
| Extra PR sections | `References` after How to Test, or none |
| Endpoint sources | `apps/api/src/interfaces/http/routes/` |
| Slice layout | API `src/modules/<context>/`, web `features/<feature>/` |
| Decision records | `docs/decisions/`, files named `NNNN-short-slug.md` |
| Stack doc | `docs/agent/stack.md` |
| Devices | iOS `iPhone 17` simulator, Android `Pixel_Phone` emulator, or none |
| Cleanup | `pnpm agents:clean` (dry run), `--yes` to remove |
| Ticket loop | `docs/agent/ticket-loop.md` (skill `autopilot`), or none |

Optional rows, for the ticket, investigation and review skills. Leave out what a project does not
use:

| Fact | Example |
| ---- | ------- |
| Tracker | `linear` team `ABC`; `github` issues; or `jira` site `<site>.atlassian.net`, cloudId `<uuid>`, project `ABC`; or two of them with a default, e.g. `linear` team `ABC` and `github` issues, new tickets on `github` |
| Error tracker | `sentry` org `<slug>`, or none |
| Logs | provider and query, e.g. `gcloud logging read --project=<id>` or `wrangler tail`, or none |
| Environments | name, URL, how to tell which version is live; mark the ones agents may only read |
| Service map | file with one row per service, for a project whose services do not all share one log source, error tracker or cluster, e.g. `docs/agent/services.md`, or none |
| Consumers | apps and repos that call this one, and the files that form the contract |
| Worktrees | command that creates and removes a worktree, or `git worktree` |
| Review evals | folder with reference reviews and `SCORES.md` for `/review eval`, or none |
| Code structure | naming guide and the check that enforces it, e.g. `docs/agent/code-structure.md`, `pnpm check:structure`, or none |
| Guarantees | the guides that carry guarantee tables, e.g. `docs/guides/*.md`, or none |
| Security | the project's known edges: how entry points are guarded, which helpers mask data, where secrets come from, a threat model or security standard to read |
| Security scan | semgrep rule files for `sec-scan.sh`, e.g. `.semgrep/`, or none |
| Data protection | who signs off a new collection, storage or sharing of data about people, and how to ask |

A missing fact is not an error. A required fact (Gate, Issue reference, Slice layout, …) is
inferred from the repo (package scripts, CI workflows, the remote, recent PRs) and the skill says
what it inferred. A missing optional fact for an outside source (Tracker, Error tracker, Logs)
means that step is skipped and the skill says so. `onboard` writes the table once so
nothing has to be inferred again.

A **Service map** is a Markdown file with one table whose first column is `Service` (then, as the
project needs them: source path, where it runs per environment, logs, errors, how to read the live
version) and, when rows share values, tables whose first column is `Key` that the rows name (log
sources, error-tracker instances). With one, a skill looks a service up before it queries anything:
`facts-route.sh <service or path>` prints the row and the keys it names. The row beats the general
**Logs** and **Error tracker** facts; a service with no row is reported, never guessed
([HR-0020](https://github.com/MRdevX/capo/blob/main/docs/decisions/0020-service-map.md)).

A repo you cannot commit agent files to (an employer's or a client's) keeps the same table in an
untracked `CLAUDE.local.md`, and facts shared by every repo of one owner go in a `CLAUDE.md` in
their parent folder. Skills read facts from whichever is loaded.

Skills in this repo stay generic: no employer, client, product, host, ticket or person names. A
detail that is true for one owner only is a Project fact, never skill text
([HR-0011](https://github.com/MRdevX/capo/blob/main/docs/decisions/0011-global-install-and-local-facts.md)).

## 10. Security

- Every entry point (route, RPC, queue consumer, event handler, webhook) authenticates and
  authorizes its caller, or is public on purpose and says so. An object fetched by an id from
  the request is checked against the caller before it is returned or changed.
- Request data reaches a query, shell, file path, URL or template only as a parameter or
  through an allowlist, never by string building.
- Data about a person, tokens, credentials and signed URLs stay out of logs, error bodies, URLs
  and analytics. Log an id, masked where the project has a helper for it.
- Secrets come from the project's secret store at runtime. No fallback value when one is
  missing: fail closed, at startup.
- A security control (validation, rate limit, signature check, audit log) is not removed or
  switched off by default without a decision record.
- New dependencies, base images and CI actions are pinned (lockfile, digest or commit SHA) and
  come with the fewest permissions that work.
- A public repository never runs a job on a self-hosted runner: a fork's pull request could run
  code on it. Private repositories run CI on the workstation first
  ([HR-0043](https://github.com/MRdevX/capo/blob/main/docs/decisions/0043-workstation-runners-first.md)).
- A pull request a bot opens gets a check before it merges, and that check never runs with a
  person's access: a hosted runner, or a container thrown away after the job. Auto-merge is only
  for a branch that requires the check
  ([HR-0045](https://github.com/MRdevX/capo/blob/main/docs/decisions/0045-update-automation-in-three-tiers.md)).
- A change that collects, stores or shares data about people in a new way is flagged to the
  person in the **Data protection** fact before it goes live.
- The scan and the review pass: [`security.md`](shared/references/security.md), agent `furio`
  ([HR-0014](https://github.com/MRdevX/capo/blob/main/docs/decisions/0014-security-pass.md)).
- Upgrades, advisories and leaked secrets: [`maintenance.md`](shared/references/maintenance.md),
  agent `bobby`
  ([HR-0044](https://github.com/MRdevX/capo/blob/main/docs/decisions/0044-maintenance-pass.md)).
  A leaked secret is rotated by its owner before anything else; history is not rewritten.
