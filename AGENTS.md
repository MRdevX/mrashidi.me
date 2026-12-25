# Project context for AI agents

Personal site and portfolio for Mahdi Rashidi at [mrashidi.me](https://mrashidi.me): about, CV,
projects, blog (Medium RSS), contact, and the Ask MR chat assistant. A pnpm + Turborepo
monorepo ([DR-0005](docs/decisions/0005-turborepo-web-on-vercel-api-on-workers.md)):

| Path | Package | What |
| ---- | ------- | ---- |
| `apps/web/` | `@mrashidi/web` | The Next.js site, deployed on Vercel (Root Directory `apps/web`) |
| `apps/api/` | `@mrashidi/api` | Hono content API on Cloudflare Workers with D1 (`api.mrashidi.me`, `workers.dev` for Vercel), read-only `/v1/*` routes behind `CONTENT_API_TOKEN`, the Ask MR model call on Workers AI (`POST /v1/ask-mr/chat`), and contact and CV email through Resend (`POST /v1/mail/*`) |
| `infra/` | — | Terraform: zone DNS, D1, `api.mrashidi.me`, Vercel project, GitHub secrets ([docs/infrastructure.md](docs/infrastructure.md)) |
| `packages/types/` | `@mrashidi/types` | Zod content contract (profile, about, resume, projects, Ask MR knowledge) and the fake fixture dataset (`@mrashidi/types/fixtures`) |

Personal data moves to D1
([DR-0006](docs/decisions/0006-personal-data-in-d1.md)).

## Stack

- **Framework:** Next.js 16 (App Router), React 19
- **Language:** TypeScript (strict)
- **Styling:** Tailwind v4, shadcn/ui (new-york, RSC), CVA, clsx/tailwind-merge
- **Lint & format:** Biome only (no ESLint or Prettier)
- **Monorepo:** pnpm workspaces, Turborepo (`turbo.json`), shared `tsconfig.base.json`
- **API:** Hono on Cloudflare Workers, D1 with Drizzle, Workers AI (Ask MR), Wrangler; Worker tests with `@cloudflare/vitest-plugin`
- **Tests:** Vitest (unit, `apps/web/tests/unit/`), Playwright (E2E, `apps/web/tests/e2e/`)
- **Other:** Vercel AI SDK (Ask MR, model on Workers AI), Resend and React Email (in the API), Upstash Redis, Sentry, Vercel (Analytics, Speed Insights, Blob), PWA (Serwist)

Pinned versions, official docs, and house conventions per library: [docs/agent/stack.md](docs/agent/stack.md).
Naming, public feature entries, and slice import rules: [docs/agent/code-structure.md](docs/agent/code-structure.md).

## Path aliases

Inside `apps/web`, these aliases (from `apps/web/tsconfig.json`) reach `src/`. Paths in the
rest of this file are from the repo root. Within a feature, prefer relative imports; another
feature is imported through its public entry ([code structure](docs/agent/code-structure.md)).

- `@/` → `src/` (`@/features/<feature>` for a slice barrel)
- `@app/*` → `src/app/*`
- `@components/*` → `src/components/*`
- `@lib/*` → `src/lib/*`

## Commands

Run from the repo root. Per-package scripts: `pnpm --filter @mrashidi/web <script>`.

- **Gate:** `pnpm gate` (Biome, agent tooling, structure, migrations, personal-data, script
  tests with coverage, then `turbo run typecheck test` with coverage, then the coverage floors).
  Pre-push runs it. `pnpm gate:affected` limits turbo to packages changed against `origin/main`.
- **Lint/format:** `pnpm check`; `pnpm check:fix` to fix.
- **Structure:** `pnpm check:structure` fails on `@/features/<name>/<deep>` imports from outside
  that feature. Allowed public entries: the barrel, `/server`, and `/terminal`. Tests may import
  internals. Guide: [docs/agent/code-structure.md](docs/agent/code-structure.md).
- **Unit tests:** `pnpm test` (all packages, no coverage); watch with `pnpm --filter @mrashidi/web test:watch`
- **Coverage:** `pnpm test:coverage` (the three Vitest suites with coverage, then the floors);
  `pnpm test:coverage --raise` lifts a floor. `pnpm test:scripts` runs the root and infra
  JavaScript tests with Node coverage, then the `scripts` floor. Guide: [docs/agent/code-structure.md](docs/agent/code-structure.md#coverage).
- **E2E:** `pnpm test:e2e`; UI/debug modes via `pnpm --filter @mrashidi/web test:e2e:ui|test:e2e:debug`
- **Build:** `pnpm build:fast` (web, no sitemap/OG generation); `pnpm build` (turbo, full)
- **Ask MR eval:** `pnpm eval:ask-mr` (against `pnpm dev:api`; spends Workers AI neurons)
- **Dev:** `pnpm dev` (turbo, every app's `dev`); `pnpm dev:web`, `pnpm dev:api` (Wrangler on `:8787`)
- **Infra:** `pnpm infra:plan:<root>` / `pnpm infra:apply:<root>` (`bootstrap`, `global`, `production`, `github`), wrapped in `op run --env-file infra/.env.op --`
- **API data:** `pnpm --filter @mrashidi/api db:migrate:local`, then `db:seed` (fixtures; `--source <dir>` for real data); `pnpm check-migrations`; `pnpm --filter @mrashidi/api fixtures:update` rewrites the read-model fixtures in `packages/types/fixtures/api/`

## Skills

Project and third-party skills live in `.agents/skills/`; `.claude/skills` and `.cursor/skills` are symlinks to it.
`pnpm check:agent-tooling` checks the links, the frontmatter, and the vendored house files.
capo's skills are vendored into `.agents/skills/` beside the project's own, and its agents into
`.claude/agents/` and `.cursor/agents/` (`/pr`, `/review`, …), so Cursor, Codex and cloud agents
get them too. The capo plugin is off in `.claude/settings.json`, or each would load twice
([DR-0021](docs/decisions/0021-vendor-capo-for-every-agent-tool.md)). Each `mrashidi-*` project
skill runs after or around its capo counterpart. Third-party skills are vendored with their source
and hash in `skills-lock.json`; `design-taste-frontend` is long, so it loads only when invoked
by name.

## Decision records

Read [docs/decisions/README.md](docs/decisions/README.md) and search `docs/decisions/` for the
area you touch before feature work. An `accepted` record is binding.

## House rules

This project follows the shared house rules from capo (`github.com/MRdevX/capo`). The rules,
hooks, loop, skills and agents are vendored by `pnpm house-rules:sync`.

@.agents/house-rules.md

Never edit a file listed in `.agents/house-rules.lock.json`: change it in capo, then run
`pnpm house-rules:sync` (it clones or pulls `~/.house-rules`; set `HOUSE_RULES_DIR=<checkout>`
to copy from a local checkout). The weekly `capo-sync.yml` workflow opens that PR on its own.

### Project facts

| Fact | Value |
| ---- | ----- |
| Gate | `pnpm gate` (pre-push runs it; collects coverage and judges the floors) |
| Issue reference | `- Fixes #123`, one line per issue, in the `References` section |
| Extra PR sections | `References`, last |
| Endpoint sources | `apps/web/src/app/api/**/route.ts`, `apps/api/src/modules/*/http/*.ts` |
| Slice layout | API: `apps/api/src/modules/<module>/{domain,application,infrastructure,http}/`, composed in `apps/api/src/app.ts`. Web: `apps/web/src/features/<feature>/`. Layered slices use `domain/`, `application/`, `infrastructure/`, `ui/` (see `apps/web/src/features/projects/`); Ask MR splits `client/`, `server/`, `ui/`. Server-only code in a flat slice sits behind a `server` entry that client code never imports. Ask MR also exposes `apps/web/src/features/ask-mr/terminal.ts`, which re-exports only `AskMrTerminalAnswer` for the home terminal. Shared UI in `apps/web/src/components/`, shared logic in `apps/web/src/lib/`; code with consumers in two apps goes to `packages/<name>/` |
| Decision records | `docs/decisions/`, files `NNNN-short-slug.md` |
| Stack doc | [`docs/agent/stack.md`](docs/agent/stack.md) |
| Devices | none |
| Cleanup | none |
| Ticket loop | none |
| Tracker | `github` issues |
| Error tracker | `sentry` org `notable-nomads`, project `mrashidi-me` (web only; the API has none) |
| Logs | API: `pnpm --filter @mrashidi/api exec wrangler tail`, stored in Workers Logs for `mrashidi-api`. Web: Vercel runtime logs, project `mrashidi-me`, team `notablenomads` |
| Environments | Production, read-only for agents. Web: `https://www.mrashidi.me`, from `main`; version at `/api/version`. API: `https://api.mrashidi.me`, from a published release; live version from `wrangler deployments status` in `apps/api`. Probe the API on its workers.dev host ([why](docs/infrastructure.md#bot-fight-mode)). Web PRs get a Vercel preview |
| Consumers | `apps/web` calls `apps/api`; the contract is `packages/types/src/`. Content is seeded from the private `mrashidi-data` repo |
| Code structure | [`docs/agent/code-structure.md`](docs/agent/code-structure.md); `pnpm check:structure` |
| Security | API: every `/v1` route needs a bearer token (`apps/api/src/shared/http/require-content-token.ts`); `/health` is public. Web: `createMiddleware` in `apps/web/src/lib/api/middleware.ts` (rate limit, `auth()`, validation); Ask MR guards in `apps/web/src/features/ask-mr/server/`. Secrets: [docs/infrastructure.md](docs/infrastructure.md#tokens-and-secrets) |

### mrashidi.me specifics

These add to the house rules; none of them loosen one.

- Next.js 16 changed APIs and conventions: read `apps/web/node_modules/next/dist/docs/` before writing Next code.
- `apps/web/src/app/` stays thin: a route file composes a feature from `apps/web/src/features/<feature>/`.
- Site content (profile, about, resume, projects) comes from the content API through `@/lib/content`: `useContent()` in client components, `getSiteContent()` / `getAskMrContent()` on the server. Fetches are tagged `content` and revalidate hourly or on `POST /api/revalidate`. Without `CONTENT_API_URL` the fixtures are served (`fixtureSiteContent` in `@/lib/content/fixtures`); tests render inside `ContentProvider` with them ([DR-0006](docs/decisions/0006-personal-data-in-d1.md)).
- Rules derived from content (experience durations, skill tiers and groups, featured skills, project slugs and years, the catalog overview, the Ask MR knowledge context) live in the API module's `domain/` and reach the web as read models; the web formats and filters them but does not re-derive them ([DR-0009](docs/decisions/0009-api-owns-content-derivations.md)).
- JSON API routes wrap their handler in `createMiddleware` from `@/lib/api/middleware`. The Ask MR routes (`api/chat/**`) run the guards in `apps/web/src/features/ask-mr/server/` instead. Home loads the terminal Ask MR UI through `@/features/ask-mr/terminal`, not the slice barrel or `ui/` internals.
- Ask MR answers only from the content API: the site content plus the knowledge context the API builds at `/v1/knowledge/context` ([DR-0009](docs/decisions/0009-api-owns-content-derivations.md)). Never add contact details beyond the site's, residence or visa status, compensation, or anything that could be misused; `AskMrKnowledgeSchema` in `packages/types` rejects it at seed time.
- No personal data in this repo: real content lives in the private `mrashidi-data` repo. `pnpm check:personal-data` (in the gate) fails on known names from it, stored as hashes; after adding employers, clients or institutions there, run `node scripts/check-no-personal-data.mjs --update ../mrashidi-data`.
- capo's counts on the capo page come from `apps/web/src/features/capo/capo.counts.json`, which `pnpm house-rules:sync` rewrites from the capo checkout. Never edit it by hand.
- Content goes live when `mrashidi-data` merges to `main` ([DR-0022](docs/decisions/0022-publish-content-when-the-data-repo-merges.md)); nobody seeds production by hand.
- `TODO` needs a GitHub issue: `TODO(#123)`.
- Commit scopes: the feature or area, e.g. `ask-mr`, `blog`, `resume`, `projects`, `contact`, `ui`, `api`, `deps`, `ci`, `agents`, `docs`.
- Releases: a merge to `main` runs `main.yml`, where cocogitto bumps the version, writes `CHANGELOG.md` and rolls one draft release. Publishing the draft ships the API and Terraform (`release.yml`, [DR-0019](docs/decisions/0019-publish-the-draft-release-to-ship.md)). Don't bump the version or edit the changelog by hand.

## Pull requests

Every PR body follows [`.github/pull_request_template.md`](.github/pull_request_template.md);
skill `/pr` writes it. Overview, What Changed (`Area | Before | After`), Breaking
Changes and Affected Endpoints only when they apply, How to Test ending with `pnpm gate`, then
References.
