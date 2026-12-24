---
name: migration-check
description: >-
  Review: Reviews the database migrations in a diff for what hurts in production: long locks,
  index builds that block writes, renames and drops that running code still reads, backfills inside
  a schema migration, a `down` that cannot run, order against the base branch, drift from the
  entity or model definitions, and whether old code survives the new schema during rollout. Reads
  the diff only and never connects to a database. Use when a diff adds or changes a migration, or
  when asked "is this migration safe", "will this lock the table", or "can we deploy this schema
  change without downtime". The rest of the diff is `/review`.
argument-hint: "[base branch, commit or PR]"
---

A migration runs once, against production data, while the old code is still serving. This skill
reads the migration files in `git diff <base>...HEAD` (default base: the default branch) and the
entities or models they belong to. It never runs a migration and never opens a database
connection; table sizes come from the user or are marked unknown.

When the Project facts or `.claude/rules/` name a database rule file, read it first: the project's
own rules (naming, one change per migration, how backfills run) beat the table below.

## 1. Find the migrations

`git diff --name-status <base>...HEAD`, filtered to the project's migration folder (from the rule
file, the ORM config, or the names: `migrations/`, `db/migrate/`, `*.sql`). Note the engine and
its major version, since the safe shape depends on both. No migration in the diff: say so and stop.

## 2. Check each statement

| Look for | Why it hurts | Safer shape |
| --- | --- | --- |
| A new column with a volatile default (`now()`, a random id), or any default on an old engine version | The table is rewritten under an exclusive lock | Add the column nullable, backfill in batches, then set the default and the constraint |
| `NOT NULL` added without a default or a finished backfill | Fails on existing rows, or scans the table under lock | Postgres: `CHECK (col IS NOT NULL) NOT VALID`, validate, then `SET NOT NULL`. MySQL: backfill first, then alter with an online algorithm |
| A column type change (`ALTER TYPE`, wider or narrower, a new collation) | Table rewrite and index rebuild under lock | A new column, dual write, backfill, switch reads, drop the old one later |
| A foreign key or check constraint added in one step | Validating scans the table while writes wait | Postgres: add `NOT VALID`, then `VALIDATE CONSTRAINT` in a second statement. MySQL: check that the alter runs `INPLACE` or use an online schema tool |
| An index created without the online option | Writes block for the whole build | Postgres: `CREATE INDEX CONCURRENTLY`, which cannot run inside a transaction, so the migration turns its transaction off; a failed build leaves an invalid index to drop. MySQL: `ALGORITHM=INPLACE, LOCK=NONE` |
| A rename or drop of a column or table that running code reads | Old pods fail from the moment it runs until the rollout ends | Expand/contract over releases: add the new one, write both, move reads, drop in a later release |
| A data backfill inside the schema migration | One long transaction, locks held, and a failed deploy cannot be retried in parts | A separate batched job or data migration, safe to run twice |
| No lock or statement timeout on a busy table | The alter queues behind a long query and every other query queues behind it | Set a lock timeout for the migration and retry |
| A `down` that is missing, empty, or cannot restore what `up` dropped | A rollback is not possible when it is needed | A `down` that runs, or a stated "irreversible" with the restore plan |
| Order and timestamps | A migration older than the latest one on the base branch may never run, or runs out of order | Rebase and regenerate the timestamp so it is the newest |
| Drift from the entity or model | A generated migration that also changes things the diff did not touch, or a model change with no migration | Regenerate from the current base; keep one change per migration |
| An enum value added or removed | Postgres: adding a value cannot be used in the same transaction; removing one rewrites the type | Add in its own migration; never remove while rows or code use it |

## 3. Ask the deploy-order question

For every change, answer in one line: during the rollout, does the old code run against the new
schema, and does the new code run against the old one if the migration is late or rolled back?
A "no" on either is a finding, even when each statement is safe on its own. Check how the
project runs migrations (before the rollout, at start-up, by hand) before answering.

## Report

The findings table, most dangerous first:

| File:line | Risk | Safer shape |
| --- | --- | --- |

Each risk in one sentence, naming the table and the lock or the failing reader. Then: the
deploy-order answer per migration, what could not be judged from the diff (table size, engine
version, traffic), and "no findings" in one line when that is the result.
