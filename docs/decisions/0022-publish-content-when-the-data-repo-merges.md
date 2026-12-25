---
id: 0022
title: Publish content from a workflow in the data repo when its main branch changes
issues: []
status: accepted
date: 2026-12-25
supersedes: []
superseded_by: []
related: [DR-0006, DR-0019]
areas: [ci, infra, api]
---

# DR-0022: Publish content from a workflow in the data repo when its main branch changes

> A push to `main` in the private `mrashidi-data` repo validates the content, seeds production D1
> and refreshes the site cache, from a workflow that lives in that repo. Nobody runs
> `db:seed --remote` from a laptop any more. The workflow runs this repo's seed script at the
> latest published release, so the SQL matches the schema that is deployed.

## Context

Content reached production only when someone ran
`pnpm --filter @mrashidi/api db:seed --source ../mrashidi-data --remote` by hand
([DR-0006](0006-personal-data-in-d1.md)). On 2026-12-25 the capo project card still said
"20 skills and 8 subagents" while capo had 27 and 10: the data had not been edited, and an edit
would still have needed the manual seed. Two steps a person has to remember, for every change.

The seed script and the Zod contract live here, in a public repo. The content is private.

## Decision

- `mrashidi-data` has one workflow, `publish.yml`. On a pull request it checks out this repo at
  the latest published release, applies the migrations to a local D1 and seeds it from the
  branch, which proves the content passes `ContentSchema` and the SQL runs. On a push to `main`
  it does the same, then seeds the remote D1 and calls `POST /api/revalidate`.
- The workflow checks out the latest published release of this repo, never `main`: the API and
  its migrations ship on a published release ([DR-0019](0019-publish-the-draft-release-to-ship.md)),
  so that tag is the schema production has.
- Its secrets live in `mrashidi-data`: `CLOUDFLARE_API_TOKEN` (a token of its own, "mrashidi
  content", with Account · D1 edit and nothing else), `REVALIDATE_SECRET`, and the variable
  `CLOUDFLARE_ACCOUNT_ID`. They are set from the vault with `gh secret set`
  ([infrastructure](../infrastructure.md#content-publishing)).
- A content change that needs a new column or section waits for the release that ships the
  migration. Until then the pull request check in `mrashidi-data` fails, which is the signal.

## Consequences

- **Gains:** merging a content change publishes it, in about two minutes, with the validation a
  laptop run could skip. Rollback is a revert in `mrashidi-data`.
- **Costs:** a second repo now holds a production credential, and three values are set by hand
  there instead of by Terraform.
- **Accepted risks:** a bad merge goes live without a second look. The schema check and the
  seed-time knowledge guard catch malformed or forbidden content; wrong but well-formed content
  is fixed by a revert, which republishes.

## Alternatives considered

| Option | Why not |
| ------ | ------- |
| Run the seed from a workflow in this repo | This repo is public, so its Actions logs are too. A validation error names fields of private content, and the job would need a token that reads the private repo |
| Manage the data repo's secrets in the Terraform `github` root | That root writes one repository's secrets. A second repository for three values is more machinery than three `gh secret set` lines |
| Reuse the "mrashidi deploy" token | It can also edit Workers scripts and routes. Seeding needs D1 edit only |
| Keep the manual seed | It is the step that was forgotten |
