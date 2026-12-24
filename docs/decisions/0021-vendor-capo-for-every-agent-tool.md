---
id: 0021
title: Vendor capo's skills and agents again, so Cursor and cloud agents get them
issues: []
status: accepted
date: 2026-12-24
supersedes: [DR-0018]
superseded_by: []
related: [DR-0001]
areas: [tooling]
---

# DR-0021: Vendor capo's skills and agents again, so Cursor and cloud agents get them

> `pnpm house-rules:sync` runs capo's own wrapper (`scripts/house-rules.mjs`), which vendors
> everything capo ships to a project:
>
> - the rules, hooks, loop and shared references into `.agents/`
> - capo's skills into `.agents/skills/` beside the project's own
> - the agents into `.claude/agents/`, plus Cursor's copies in `.cursor/agents/`
>
> The capo plugin is off in `.claude/settings.json`, so nothing loads twice. Skills have no
> `capo:` prefix here (`/pr`, `/review`). A weekly workflow (`capo-sync.yml`) opens a PR when
> capo changes.

## Context

- DR-0018 took capo's skills from the Claude Code plugin. The plugin reaches Claude Code, and
  Cursor on the owner's Mac. It does not reach Cursor Cloud Agents, automations, Codex or a
  colleague's machine
  ([capo HR-0042](https://github.com/MRdevX/capo/blob/main/docs/decisions/0042-vendor-for-every-agent-tool.md)).
- This repo is worked on through Cursor Cloud Agents too, which read only what is committed.
- capo's `sync` now keeps a vendored copy and the plugin from overlapping: it sets `capo@capo` to
  `false`. Claude Code and Cursor both honour that.
- The old `scripts/house-rules.mjs` copied five files by hand, so it would miss every file capo
  adds.

## Decision

- **The sync script** is capo's wrapper template, run by `pnpm house-rules:sync`. It clones or
  pulls `~/.house-rules`, and `HOUSE_RULES_DIR` points it at a local checkout.
- **What it vendors:** everything capo vendors into a project, recorded with hashes in
  `.agents/house-rules.lock.json`. The project's own skills in `.agents/skills/` are not in the
  lock, and sync leaves them alone.
- **The plugin** is `false` in `.claude/settings.json`.
- **Biome** ignores `.claude/shared`, the link to the vendored `.agents/shared`, as it already
  ignores `.agents`.
- **Keeping current:** `.github/workflows/capo-sync.yml` runs capo's sync every Monday and keeps
  one PR open. It needs the `CAPO_SYNC_APP_CLIENT_ID` variable and the
  `CAPO_SYNC_APP_PRIVATE_KEY` secret of the GitHub App that opens it.

## Consequences

- **Gains:**
  - Cursor (local and Cloud Agents), Codex and colleagues get capo's skills and agents.
  - Read-only reviewers are `readonly` in Cursor.
- **Costs:** updates arrive as a weekly PR to review, not instantly through the plugin.
- **Accepted risks:** Cursor may list a skill once per folder it finds it in.

## Alternatives considered

| Option | Why not |
| ------ | ------- |
| Keep DR-0018 (plugin only) | Cursor Cloud Agents and colleagues get no capo skills |
| Plugin and vendored copy together | Every skill loads twice |

## Implementation

- `scripts/house-rules.mjs`, `scripts/house-rules.test.mjs`, `package.json`, `biome.json`
- `.agents/`, `.claude/agents/`, `.cursor/agents/`, `.claude/shared`, `.claude/settings.json`
- `.github/workflows/capo-sync.yml`, `AGENTS.md`, `docs/agent/stack.md`

## Revisit when

- Cursor documents loading Claude Code plugins in Cloud Agents.
