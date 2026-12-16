---
id: 0019
title: Version with cocogitto on merge and ship the API and infra by publishing the draft release
issues: []
status: accepted
date: 2026-12-16
supersedes: ["DR-0008"]
superseded_by: []
related: [DR-0005, DR-0017]
areas: [ci, infra, api]
---

# DR-0019: Version with cocogitto on merge and ship the API and infra by publishing the draft release

> A merge to `main` makes one version commit with cocogitto and rolls one draft GitHub release.
> Publishing the draft is the only switch to production for the API and Terraform. The
> `deploy-gate` approval is gone; Vercel still deploys the web from `main`. The plumbing comes
> from the shared `MRdevX/workflows` repository, the same flow the other projects use.

## Context

DR-0008 chose apply-on-merge behind an approval because every merge already released itself
through standard-version, so a release-gated deploy would have gated nothing. That left three
ways to ship in one repo (an approval for the API, an approval per Terraform root, Vercel on its
own) and a 150-line release workflow chained to CI through `workflow_run`. standard-version is
no longer maintained. The other projects version with cocogitto and ship by publishing a draft;
this one was the exception, with its own copies of the setup actions.

## Decision

- `main.yml` calls the shared `version.yml` on every push to `main`: `cog bump` (a patch when no
  commit is a `feat` or a fix), `CHANGELOG.md`, tag `vX.Y.Z`, one rolling draft release.
  `cog.toml` writes the version into `package.json` and `apps/web/package.json`.
- `release.yml` runs when a release is published, or on dispatch with a tag: it resolves the tag,
  refuses one that is not on `main`, calls `infra.yml` to plan and apply `global` then
  `production` at that commit, then calls `deploy-api.yml`.
- `infra.yml` plans on PRs and weekly for drift. It applies only when called with `apply`.
- `deploy-api.yml` has no push trigger. A dispatch redeploys a branch by hand.
- `ci.yml` calls the shared `check.yml`; Node and Terraform setup are the shared actions.
- No job uses the `deploy-gate` environment, and `live/github` no longer declares it.

## Consequences

- **Gains:** one switch for the API and infra, with release notes that say what ships. Three
  workflows and two local actions fewer to maintain. A bad merge no longer waits in an approval
  queue that blocks the next one.
- **Costs:** the API deploys and Terraform applies on every published release, also when neither
  changed; both are idempotent and take about two minutes. The web and the API ship at different
  moments: a web change that needs a new API field must wait for the release, as it already
  waited for the approval.
- **Accepted risks:** the plan is no longer read between plan and apply at ship time. Read the
  plan comment on the PR; the release run still fails before apply when the plan errors. The
  version commit is pushed with the job token, which the `protect-main` ruleset allows today
  (it blocks deletion and force-pushes only).

## Alternatives considered

| Option | Why not |
| ------ | ------- |
| Keep DR-0008 and only swap standard-version for cocogitto | Leaves a draft release that ships nothing next to an approval that does |
| Gate the web on the release too | Needs Vercel's production deploys turned off and a Vercel token in CI, for a site whose previews already cover review |
| Deploy the API only when `apps/api` changed since the last release | More workflow for a two-minute idempotent deploy |

## Implementation

- `.github/workflows/main.yml`, `release.yml`, `infra.yml`, `deploy-api.yml`, `ci.yml`
- `cog.toml`
- `infra/live/github/main.tf`: apply it from a workstation to delete the `deploy-gate` environment

## Revisit when

- The web and the API need to ship together.
- A second person can publish releases, so a review step before production matters again.
