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
