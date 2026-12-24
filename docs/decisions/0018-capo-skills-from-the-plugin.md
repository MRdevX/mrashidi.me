---
id: 0018
title: Take capo's skills and agents from the plugin, vendor only the rules and hooks
issues: []
status: superseded
date: 2026-12-12
supersedes: [DR-0001]
superseded_by: [DR-0021]
related: []
areas: [tooling]
---

# DR-0018: Take capo's skills and agents from the plugin, vendor only the rules and hooks

> capo's skills and agents reach this repo through the capo Claude Code plugin, which
> `.claude/settings.json` enables for every session (`/capo:pr`, `/capo:review`, …). They are
> no longer copied into `.agents/`. `.agents/house-rules.md`, `.agents/hooks/` and
> `.agents/cloud-session-start.sh` stay vendored with hashes in `.agents/house-rules.lock.json`;
> `pnpm house-rules:sync` copies only those files. Everything else DR-0001 decided stands: the
> `@.agents/house-rules.md` import, `pnpm check:agent-tooling` in the gate, the skill symlinks,
> `pnpm gate`, the comment bar, the PR template and one-line commits.

## Context

- DR-0001 vendored the house rules and the `mr-*` skills with `pnpm house-rules:sync`. The
  house rules repo has since been published as capo, a Claude Code plugin
  (HR-0016 in capo), and renamed seven skills in 2.0.0 (HR-0018 in capo).
- The plugin is enabled on the owner's machine. With the vendored copy also present every
  capo skill loaded twice: `/deliver` beside `/capo:pr`, `/vet` beside `/capo:review`, under
  the pre-2.0 names. capo's README says to use the plugin or a vendored copy, not both.
- `sync` has no mode that copies the rules without the skills, and the plugin ships no hooks:
  the Bash guard, format on edit, post-compaction context and the cloud session hook still need
  a copy in the repo.

## Decision

- `.claude/settings.json` lists the capo marketplace (`MRdevX/capo`) in
  `extraKnownMarketplaces` and enables `capo@capo`, so local and cloud sessions get the same
  skills and agents.
- `.agents/skills/` holds only the `mrashidi-*` project skills and the third-party skills in
  `skills-lock.json`. `.agents/loop/`, `.agents/shared/`, `.agents/ticket-format.md`,
  `.claude/agents/` and `.claude/shared` are removed.
- `scripts/house-rules.mjs` clones or pulls `~/.house-rules` (or `HOUSE_RULES_DIR`), copies the
  rules, the three hooks and the cloud session hook, and rewrites the lock with their hashes and
  the capo commit. `pnpm house-rules:install` is removed: the plugin replaces the global install.
- `pnpm check:agent-tooling` keeps failing on an edited vendored file. It no longer link-checks
  `.agents/house-rules.md`, whose relative links point into the capo repo.

## Consequences

- **Gains:** each capo skill loads once, under its 2.0 name; skill updates arrive with the
  plugin instead of a sync PR; the repo carries about 120 fewer vendored files.
- **Costs:** Cursor and Codex no longer see capo's skills, only the rules and the project
  skills. Skill references in project skills use `/capo:<name>` instead of a relative link.
- **Accepted risks:** a session where the plugin cannot install (no network to GitHub) has the
  rules but not capo's skills. The rules still apply; the project skills still work.

## Alternatives considered

| Option | Why not |
| ------ | ------- |
| Keep vendoring and sync to 2.0.0 | Every skill still loads twice wherever the plugin is enabled, which is every session on this machine |
| Vendor, and disable the plugin for this repo | Each new capo release needs a sync PR here, and `/capo:*` works in every other project but not this one |
| Drop the vendored rules too, rely on the plugin | The plugin ships no rules file or hooks; `AGENTS.md` imports the rules from `.agents/` and Cursor reads them there |

## Implementation

- [x] Plugin enabled — `.claude/settings.json`
- [x] Vendored skills, agents, loop and shared files removed — `.agents/`, `.claude/`
- [x] Rules-only sync — `scripts/house-rules.mjs`, `.agents/house-rules.lock.json`, `package.json`
- [x] Tooling check — `scripts/check-agent-tooling.mjs`
- [x] Docs — `AGENTS.md`, `.agents/skills/mrashidi-*`

## Revisit when

- Cursor or Codex become a regular host for this repo and need capo's skills.
- capo ships its hooks or a rules-only sync, so the local script can go.
