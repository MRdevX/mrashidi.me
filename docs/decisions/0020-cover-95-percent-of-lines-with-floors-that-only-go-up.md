---
id: 0020
title: Cover 95% of lines, and let a floor per workspace only go up until then
issues: []
status: accepted
date: 2026-12-24
supersedes: []
superseded_by: []
related: [DR-0017]
areas: [ci, app, api, tooling]
---

# DR-0020: Cover 95% of lines, and let a floor per workspace only go up until then

> `@mrashidi/web`, `@mrashidi/api` and `@mrashidi/types` each cover at least 95% of their lines
> with their own Vitest suite. A workspace that is not there yet has a floor, which is what it
> covers today rounded down. The gate fails when a workspace drops below its floor, when a floor
> is lowered, and when a new source file covers less than 95% of its lines. Lines are enforced;
> branches are only printed.

## Context

Coverage was only partly set up. `@mrashidi/web` had `pnpm --filter @mrashidi/web test:coverage`
(Vitest 5.1.2, v8, text/json/html). That run had no threshold, was not in `pnpm gate`, and did
not count files the tests never load: it printed 81.89% lines (1646/2010) from 191 of 310 `src`
files. `@mrashidi/api` and `@mrashidi/types` ran Vitest with no coverage provider. There was no
floor, no CI coverage step, and no repo-wide number.

A workspace below 95% cannot take a flat check: every pull request would fail until the gap
closed. The 81.89% web figure is the wrong baseline, because a file no test loads counts at 0%.
Remeasured on this change with Vitest 5.1.2, `@vitest/coverage-v8`, and untested files included:

| Workspace | Lines | Branches | Functions | Floor |
| --------- | ----: | -------: | --------: | ----: |
| `@mrashidi/web` | 51.82% (1654/3192) | 52.14% (926/1776) | 49.02% (500/1020) | 51 |
| `@mrashidi/api` | 83.68% (528/631) | 65.17% (189/290) | 87.09% (263/302) | 83 |
| `@mrashidi/types` | 100% (57/57) | 100% (4/4) | 66.67% (2/3) | 95 |

The API Worker suite wrote `apps/api/coverage/unit/lcov.info` with all 84 in-scope files.

## Decision

1. Every workspace that already has a Vitest `test` script covers at least 95% of its lines:
   `@mrashidi/web`, `@mrashidi/api`, `@mrashidi/types`.
2. **Its own tests count.** A workspace's Vitest suite counts. Playwright does not, and neither
   does a test in another workspace that happens to run the code.
3. **A floor until 95.** A workspace below 95% has a whole-percent floor in
   `scripts/coverage-floors.json`, rounded down from what it covers. A floor only goes up,
   compared with the merge base of `origin/main`, and stops at 95.
4. **A new source file covers 95% of its lines** in the pull request that adds it. A git rename
   is not new. A file with no executable lines passes.
5. **Little is left out:** tests, `*.d.ts`, generated output, and dependencies.
   `scripts/coverage-scope.json` is the only list. Config modules with runtime code stay in.
   Ignore comments (`v8 ignore`) are not used.
6. **Tests assert behaviour.** Review rejects a test that only runs lines to raise the number.
7. **Lines are enforced, branches and functions are only reported.**
8. **The gate checks it.** `pnpm gate` collects coverage while it runs the tests, so no test
   runs twice, then `scripts/check-coverage.mjs` judges every workspace. `pnpm gate:affected`
   may judge only workspaces that ran, and still fails a floor that was lowered. One CI job
   and pre-push stay as [DR-0017](0017-one-ci-check-and-weekly-security-scans.md).

Root `scripts/` and infra JavaScript follow later, with their own floor after they have tests.
Until then they are unmeasured.

## Consequences

- **Gains:** a pull request shows which lines its tests miss, new code arrives tested, and the
  gap can close one workspace at a time without going back.
- **Costs:** coverage adds work to `pnpm gate` and pre-push. Everyday `pnpm test` and watch
  runs do not collect coverage and stay as fast as before. They no longer fill the Turbo cache
  for the gate, because a run with coverage is a different task.
- **Costs:** deleting well-covered code can put a workspace below its floor, and the pull
  request then has to add tests or cover what remains.
- **Accepted risks:** a line can run without being checked by any assertion, so 95% does not
  prove the tests are good. Rule 6 leaves that to review.
- **Accepted risks:** a few lines depend on the machine. A floor is rounded down to a whole
  percent to absorb that. If a floor flakes, make the test that covers those lines
  deterministic; the floor stays.
- **Accepted risks:** Worker coverage may disagree with a later Vitest or workerd bump. If the
  API report misses source files, the checker fails closed; fix the report rather than
  excluding those files.

## Alternatives considered

| Option | Why not |
| ------ | ------- |
| Turn on a flat 95% check now | Web and API sit well below 95% once untested files and scripts count, so nothing could merge until both gaps close |
| Vitest `coverage.thresholds` | Judges one process, knows nothing about the base branch, and misses a lowered floor or a new file |
| Gate on the current web report of 81.89% | That number omits files the tests never load |
| Enforce branches or functions | They sit near or below the line number; types functions can be far lower while lines are 100% |
| Leave out whatever is hard to test (scripts, config modules, UI) | The number would say 95% while code that ships has no tests |
| Coverage in a separate workflow, Codecov, or Coveralls | Runs tests twice or adds a second required signal; DR-0017 keeps one CI job |
| Count Playwright | E2E is local-only and is not the unit-coverage source |

## Implementation

- `docs/decisions/0020-cover-95-percent-of-lines-with-floors-that-only-go-up.md`
- `scripts/coverage-scope.json`, `scripts/coverage-floors.json`
- `scripts/lib/vitest-coverage.mjs`, each workspace's Vitest config
- `scripts/lib/coverage.mjs`, `scripts/lib/coverage-check.mjs`, `scripts/check-coverage.mjs`
- `scripts/test-coverage.mjs`, `pnpm test:coverage`, `pnpm gate`
- `turbo.json` `test` task

## Revisit when

- Every floor is 95: the floors file can go, and a flat check replaces it.
- Reviews keep finding tests that only run lines.
- Coverage adds more than a quarter to the time of an uncached gate.
- Root `scripts/` and infra JavaScript gain tests and a floor of their own.
