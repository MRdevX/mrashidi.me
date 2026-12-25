# Infrastructure

The site runs on two platforms ([DR-0005](decisions/0005-turborepo-web-on-vercel-api-on-workers.md)):
`apps/web` on Vercel, `apps/api` on Cloudflare Workers with D1. Terraform under [`infra/`](../infra/README.md)
owns the standing resources; Wrangler deploys Worker code. Changes plan on PRs and apply
when a release is published ([DR-0019](decisions/0019-publish-the-draft-release-to-ship.md)): the release run
plans both roots again, then applies them, then deploys the API.
A weekly scheduled run plans `main` and fails if a live resource drifted from it.

## Accounts

| What | Value |
| ---- | ----- |
| Cloudflare account | `7a13fd636e452aa1f621cc114645e586` (shared with masir and r4zzle) |
| Zone `mrashidi.me` | `e4e27fbd7bfea8bd87ea5094e8373279`, Free plan |
| Vercel project | `mrashidi-me` `prj_VBXHt24ZaW39eQpBtAunf3ukcjei`, team `notablenomads` `team_bCKuRe2AM8cqq2m3iFfobtkX` |
| Terraform state | R2 bucket `mrashidi-tf-state`, one key per root |
| Secrets | 1Password vault `Notable Nomads` (shared by the projects): one Password item per GitHub Actions secret, titled `mrashidi.me <SECRET>`, value in the password field |

## Ownership

| Owner | Owns |
| ----- | ---- |
| Terraform `live/global` | Every DNS record in the zone except custom-domain records |
| Terraform `live/production` | D1 `mrashidi-db`, Worker custom domain `api.mrashidi.me`, Vercel project settings and domains, the env vars `CONTENT_API_URL`, `CONTENT_API_TOKEN` (the read-only token on previews), `REVALIDATE_SECRET` |
| Terraform `live/github` | GitHub Actions secrets and variables |
| Wrangler | Worker code and bindings (`apps/api/wrangler.toml`, including the Workers AI `AI` binding for Ask MR, which needs no Terraform resource), Worker secrets `CONTENT_API_TOKEN`, `CONTENT_API_READ_TOKEN`, `GH_API_TOKEN` and `RESEND_API_TOKEN`, the `MAIL_FROM` and `MAIL_TO` vars, D1 migrations. No Cron Triggers: snapshots refresh on request ([DR-0012](decisions/0012-refresh-external-sources-on-request.md)) |
| By hand | API tokens, R2 S3 keys, 1Password items; R2 bucket `mrashidi-me-bucket` and its `s3.mrashidi.me` domain (outside Terraform) |
| Vercel dashboard | Every other web env var (Ask MR limits, Upstash, Sentry, reCAPTCHA, Blob, `CV_LINK_SECRET`) |

Never add a custom-domain hostname (`api`, `s3`) to `dns_records`: its owner creates and deletes that record.

To add a record, add an entry to `infra/live/global/dns_records.auto.tfvars.json` with a new slug key
and a `comment` naming the service that needs it, then open a PR. To adopt records created in the
dashboard, run `pnpm infra:import-dns`: it rewrites the JSON and `imports.tf`; delete `imports.tf` once applied.
The apex, `www` and `capo` are DNS-only: Vercel serves them and issues their certificates.
`capo.mrashidi.me` is an alias of the web project: `apps/web/next.config.mjs` rewrites its `/` to
`/projects/capo` and redirects the site's other pages to `www`.

## Tokens and secrets

| 1Password item / GitHub secret | What it is |
| ------------------------------ | ---------- |
| `CLOUDFLARE_API_TOKEN` | Cloudflare "mrashidi deploy": Account · Workers Scripts edit, D1 edit, Account Settings read; Zone `mrashidi.me` · Workers Routes edit; used by `deploy-api.yml` |
| `TF_CLOUDFLARE_API_TOKEN` | Cloudflare "mrashidi terraform": Account · D1 edit, Workers R2 Storage edit, Workers Scripts edit (attaching a Worker custom domain needs it); Zone `mrashidi.me` · DNS edit, Workers Routes edit, Zone read. Also used by `bootstrap` |
| `TF_R2_ACCESS_KEY_ID`, `TF_R2_SECRET_ACCESS_KEY` | R2 S3 key pair, Object Read & Write on `mrashidi-tf-state` only |
| `TF_VERCEL_API_TOKEN` | Vercel token scoped to the notablenomads team |
| `GITHUB_TERRAFORM_PAT` | Fine-grained PAT on this repo: Administration, Environments, Secrets, Variables write; read by `live/github` only, not copied to GitHub |
| `CONTENT_API_TOKEN` | Random 32+ bytes; bearer for every `/v1` route, set on the Worker and on Vercel production |
| `CONTENT_API_READ_TOKEN` | Random 32+ bytes; bearer for `GET /v1` routes only, set on the Worker and as `CONTENT_API_TOKEN` on Vercel previews, so a preview cannot send mail or call Workers AI ([DR-0016](decisions/0016-read-only-content-token-for-previews.md)) |
| `GH_API_TOKEN` | Fine-grained GitHub PAT, read-only on public repositories; the Worker uses it for the GraphQL API when it refreshes snapshots on request (commit activity, contributions). Vercel no longer needs `GH_REST_API_TOKEN` |
| `RESEND_API_TOKEN` | Resend API key with sending access only, for `mrashidi.me`; the Worker's `mail` module sends the contact and CV emails with it ([DR-0015](decisions/0015-email-from-api-via-resend.md)). Locally it goes in `apps/api/.dev.vars` |
| `REVALIDATE_SECRET` | Random 32+ bytes; the seed script sends it to the web app's revalidate route (Phase 5) |

Locally, Terraform reads the same values with `op run --env-file infra/.env.op -- <command>`, so values
never land in shell history or files. `live/github` reads the vault through the 1Password desktop app
(`OP_ACCOUNT=my.1password.com`, approve the prompt) and needs `TF_VAR_github_token`, a fine-grained PAT
on this repo with Secrets, Variables, Environments and Administration write, stored as
`mrashidi.me GITHUB_TERRAFORM_PAT`. No service account: nothing in CI reads 1Password.

## First run

1. Create the vault items and tokens above.
2. `pnpm infra:apply:bootstrap` (R2 write comes from the terraform token), then create the R2 S3 key pair.
3. `pnpm infra:init:github`, then `pnpm infra:apply:github`.
4. `pnpm infra:import-dns`, review the diff, `pnpm infra:init:global`,
   `pnpm infra:plan:global` must show only imports, then apply.
5. `pnpm infra:init:production`. Restore the Vercel `import` blocks from commit `0fcc2d7`
   (`infra/live/production/imports.tf`), then
   `terraform -chdir=infra/live/production apply -var api_worker_deployed=false` creates D1 and imports the
   Vercel project (plan must show no Vercel changes besides the three env vars). Put the
   `d1_database_id` output into `apps/api/wrangler.toml`.
6. From `apps/api`: `pnpm db:migrate:remote`, `pnpm exec wrangler deploy`, `wrangler secret put CONTENT_API_TOKEN`, `wrangler secret put CONTENT_API_READ_TOKEN`, `wrangler secret put GH_API_TOKEN`, `wrangler secret put RESEND_API_TOKEN`.
7. `pnpm infra:apply:production` attaches `api.mrashidi.me`.
8. `pnpm --filter @mrashidi/api db:seed --source ../mrashidi-data --remote` loads the real content the
   first time. With `REVALIDATE_URL=https://www.mrashidi.me/api/revalidate` and `REVALIDATE_SECRET` set, it
   also refreshes the site's content cache; otherwise pages pick up changes within an hour.
9. Set the [content publishing](#content-publishing) secrets in `mrashidi-data`.

After that, publishing a release applies Terraform and deploys the API through `release.yml`, and a
merge in `mrashidi-data` publishes content.

## Content publishing

A push to `main` in the private `mrashidi-data` repo runs its `publish.yml`: it checks out this repo
at the latest published release, seeds a local D1 to validate the content, then seeds production D1
and calls the revalidate route. A pull request there runs the validation only
([DR-0022](decisions/0022-publish-content-when-the-data-repo-merges.md)).

`mrashidi-data` needs these, set once from the vault:

```bash
op read "op://<vault>/mrashidi content CLOUDFLARE_API_TOKEN/credential" | gh secret set CLOUDFLARE_API_TOKEN --repo MRdevX/mrashidi-data
op read "op://<vault>/mrashidi.me REVALIDATE_SECRET/password" | gh secret set REVALIDATE_SECRET --repo MRdevX/mrashidi-data
gh variable set CLOUDFLARE_ACCOUNT_ID --repo MRdevX/mrashidi-data --body 7a13fd636e452aa1f621cc114645e586
```

The Cloudflare token is "mrashidi content": Account · D1 edit, nothing else.

## Bot Fight Mode

Bot Fight Mode is on for the zone and stays on. On the Free plan it applies to every proxied hostname,
`api.mrashidi.me` included, and cannot be skipped by rule, so it challenges non-browser requests from
datacenter IPs ([DR-0010](decisions/0010-private-content-api-over-workers-dev.md)). Consequences:

- The Vercel server calls the API on `mrashidi-api.safeman612.workers.dev`, which is outside the
  zone. Every `/v1` route there needs `Authorization: Bearer $CONTENT_API_TOKEN`; `/health` is open.
- `deploy-api.yml` does not curl the API: GitHub runners get 403 on `api.mrashidi.me`. It checks with
  `wrangler deployments status` that the version it deployed serves 100% of traffic.
- Smoke-test against the workers.dev host: `curl https://mrashidi-api.safeman612.workers.dev/health`.

## Bootstrap state

`infra/bootstrap` keeps its state on the workstation that ran it, because it creates the bucket the
other roots store state in. If that file is lost, recreate it with
`terraform -chdir=infra/bootstrap import cloudflare_r2_bucket.state 7a13fd636e452aa1f621cc114645e586/mrashidi-tf-state/default`;
the bucket has `prevent_destroy`, so a plan from empty state cannot delete it.

## Rollback

- Worker: `pnpm --filter @mrashidi/api exec wrangler rollback`.
- Content: revert the commit in `mrashidi-data`; the merge republishes.
- D1 schema: migrations are append-only; ship a new migration that reverses the change.
