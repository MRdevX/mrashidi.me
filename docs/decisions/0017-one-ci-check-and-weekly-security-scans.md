---
id: 0017
title: Run one CI check on PRs and the security scans weekly
issues: []
status: accepted
date: 2026-12-10
supersedes: []
superseded_by: []
related: [DR-0008]
areas: [ci]
---

# DR-0017: Run one CI check on PRs and the security scans weekly

> A PR gets one CI job, `CI`, which runs commitlint and `pnpm gate`. That's the same command
> pre-push runs, and `CI` is the only required status check. The web build is left to Vercel's
> preview. Dependency review runs on PRs that change dependencies. `pnpm audit` and CodeQL run
> weekly and on demand, not on every PR and push. Scorecard is removed. The API deploy no longer
> reruns the Worker tests. DR-0008's approval gate is unchanged.

## Context

The repo is public, and one person works on it. Each PR started four CI jobs (path filter,
quality, Next.js build, aggregator), three Security jobs (audit, CodeQL, dependency review) and
the Dependabot job. Each push to `main` ran CI and Security again before Release and the deploys.
Measured on the 40 runs before this change:

- Security failed on almost every run, because `pnpm audit --audit-level=high` flagged a `ws`
  advisory that came in through `miniflare`. A check that's always red gets ignored.
- The `protect-main` ruleset had no required status checks (`deletion` and `non_fast_forward`
  only), so Dependabot auto-merge didn't wait for CI. The aggregator job and the workflow
  comments assumed otherwise.
- Vercel builds every PR for its preview, so the CI build compiled the same app twice. Deploy
  API reran the Worker tests that `pnpm gate` had already run on the PR.

## Decision

- `ci.yml` has one job, `CI`: commitlint on PRs, then `pnpm gate`. It runs on every PR, with no
  path filter, because a required check that a filter skips never reports and blocks the merge.
  Pushes to `main` skip docs-only changes.
- `CI` is the only required status check on `protect-main`. It is set in the repo's ruleset
  settings, because Terraform doesn't manage the ruleset.
- `security.yml`: dependency review on PRs that touch `pnpm-lock.yaml` or a `package.json`.
  `pnpm audit --audit-level=high` and CodeQL (`security-extended`) run weekly and on
  `workflow_dispatch`. A high advisory is fixed with an override or a bump, or ignored in
  `auditConfig` with a reason.
- `scorecard.yml` is removed.
- `deploy-api.yml` sets the Worker secrets with one `wrangler secret bulk` and no longer runs the
  Worker tests. Infra lint runs on PRs only. Plans, approvals and applies stay as DR-0008 says.
- Dependabot checks GitHub Actions and Terraform monthly. npm stays weekly.

## Consequences

- **Gains:** one green or red signal per PR. Fewer runs and less wall time per PR and per merge.
  A Security failure means something again. Dependabot merges wait for CI.
- **Costs:** a new advisory or CodeQL finding in code that already merged can take up to a
  week to surface. There's no Scorecard badge or score.
- **Accepted risks:** a merge that breaks the build only shows up on the Vercel preview, which
  isn't a required check. A dependency advisory published between weekly runs is caught by
  GitHub's Dependabot alerts, which stay on.

## Alternatives considered

| Option | Why not |
| ------ | ------- |
| Keep CodeQL and the audit on every PR | Adds a minute or more of runner time to each PR. The audit was red anyway, so it gated nothing |
| Remove CodeQL and rely on default setup | Default setup runs on every push and PR as well; the weekly scheduled workflow is cheaper and keeps the extended query suite |
| Keep the CI build job | Vercel's preview already builds every PR with the production settings |
| Keep path filters plus an aggregator job | The aggregator only existed so filtered PRs could pass a required check; `pnpm gate` is fast enough to run every time |

## Implementation

- `.github/workflows/ci.yml`, `.github/workflows/security.yml`, `.github/workflows/deploy-api.yml`,
  `.github/workflows/infra.yml`, `.github/dependabot.yml`
- `pnpm-workspace.yaml` (`ws@8` override)
- [ ] `protect-main` ruleset: require the `CI` status check

## Revisit when

- Someone else starts committing here, and the build needs to block PRs, not just the preview.
- A weekly scan finds something that a per-PR scan would have stopped.
