# Code structure

Naming, public entries, and import boundaries for this repo. House rules §1 is the
source; this page is the local shape. `pnpm check:structure` enforces the web
cross-slice import rule. Slice folders are in **Slice layout** in `AGENTS.md`
([DR-0002](../decisions/0002-feature-slices.md)).

## Naming

A file name says what the file is about and what role it plays (house rules §1).

| Kind | Shape | Examples |
| ---- | ----- | -------- |
| API layers | kebab-case `<subject>.<role>.ts` | `project-queries.ts`, `project-ports.ts`, `d1-project-repository.ts`, `project-routes.ts` |
| Domain | plain names | `catalog.ts`, `filters.ts`, `project-entry.ts` |
| Web UI | PascalCase components | `ProjectsPage.tsx`, `SearchField.tsx` |
| Hooks | `use` + subject | `useBlogData.ts`, `useTerminal.ts` |
| Types and constants | subject + role | `askMr.types.ts`, `askMr.constants.ts`, `blog.types.ts` |
| Public entry | `index.ts` of a slice or package; extra public sub-entries below | `features/projects/index.ts`, `modules/blog/index.ts` |

An `index` file is only that public entry. Grab-bag names (`utils`, `helpers`,
`common`, `misc`, a bare `app`) stay out. A test is named after the file or
guarantee it covers: web unit tests in `apps/web/tests/unit/`, Worker tests in
`apps/api/test/`.

New files follow this table. Existing names that do not match wait until a task
touches the file (house rules §6).

## Public entries

One slice imports another only through that slice's public entry.

**Web** (`apps/web/src/features/<feature>/`):

| Entry | Import | Use |
| ----- | ------ | --- |
| `index.ts` | `@/features/<feature>` | Default public surface. Route files and other slices use this. |
| `server/index.ts` | `@/features/<feature>/server` | Server-only code. Client components never import it. Present on `ask-mr`, `contact`, and `resume`. |
| `terminal.ts` | `@/features/ask-mr/terminal` | Ask MR terminal answer for the home terminal, without loading the chat UI barrel. |

**API** (`apps/api/src/modules/<module>/`): `index.ts` is the public entry.
`apps/api/src/app.ts` is the composition root and imports each module through
`#modules/<module>/index.ts`.

## Imports

- Outside a web feature, import that feature as `@/features/<feature>`,
  `@/features/<feature>/server`, or `@/features/ask-mr/terminal`. A path such as
  `@/features/projects/domain/catalog` from `app/`, `components/`, `lib/`, or
  another feature is a slice leak.
- Inside a feature, prefer relative imports (`../../application/ProjectCatalogContext`).
- Shared code uses the path aliases in `AGENTS.md`: `@/`, `@app/`, `@components/`,
  `@lib/`. Feature code uses `@/features/<feature>` for other slices.
- Unit tests may import a slice's internals so they can cover a file in isolation.
- API modules import another module only through its `index.ts`. Relatives stay
  inside the module.

## Check

`pnpm check:structure` scans `apps/web/src` (not `apps/web/tests`) and fails on
`@/features/<name>/<deep>` imports from outside that feature. Allowed from
outside: the barrel, `/server`, and `/terminal`. `pnpm gate` runs it.

## Coverage

`@mrashidi/web`, `@mrashidi/api` and `@mrashidi/types` each cover at least 95% of
their lines with their own Vitest suite
([DR-0020](../decisions/0020-cover-95-percent-of-lines-with-floors-that-only-go-up.md)).
Root `scripts/` and infra JavaScript share one `scripts` floor, measured with
Node's test coverage. A workspace or the scripts, while under 95, has a floor in
[`scripts/coverage-floors.json`](../../scripts/coverage-floors.json). The gate
fails when:

- a workspace covers less than its floor;
- a floor is lower than on the base branch, or missing;
- a new source file covers less than 95% of its lines (a file git sees as a
  rename is not new);
- a source file is missing from the results, for example because Vitest could
  not compile it;
- a workspace that ran left no result.

```bash
pnpm test:coverage                         # every Node workspace, then the floors
pnpm test:coverage @mrashidi/web           # one workspace
pnpm test:coverage @mrashidi/web --raise   # and lift its floor to what it covers now
pnpm --filter @mrashidi/web test:coverage  # browse the web suite in coverage/index.html
```

The check prints lines and branches per workspace; only lines count. Below a
floor it lists the files with the most uncovered lines, files this branch
changed first. When a workspace covers a full point more than its floor, it
prints the `--raise` command; run it and commit the floor with the tests.

Write tests for behaviour, not for the number: a test that runs lines and
asserts nothing useful is rejected in review. Ignore comments (`v8 ignore`) are
not used. What counts and what is left out is listed only in
[`scripts/coverage-scope.json`](../../scripts/coverage-scope.json). A new
workspace needs `coverage` in its Vitest config and the
`--coverage.reportsDirectory` flag in its test script.

`pnpm --filter <pkg> test` and watch runs do not collect coverage. Playwright
does not count.

### Repo scripts

`scripts/` and the JavaScript in `infra/` share one floor, the `scripts` part of
the same file, judged by the same rules.

```bash
pnpm test:scripts                         # every script test, then the floor
pnpm test:scripts --raise                 # and lift the floor to what the tests cover now
node --test scripts/lib/coverage.test.mjs # one test file, no coverage and no floor
```

- The gate runs `pnpm test:scripts` on every pull request. When a test fails, the
  floor is not judged.
- A script no test loads counts at 0%. Node reads such a file and never runs it
  (`--test-coverage-include-all`).
- A script that a test starts as a child process counts too, unless a signal
  kills it before it exits.
- Node counts every line of a file, comments and blank lines too, where Vitest
  counts only lines with a statement. Compare the number with earlier script
  runs, not with a workspace.
- Shell scripts and the vendored files in `.agents/` do not count.
