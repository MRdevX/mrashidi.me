import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "check-migrations.mjs");
const roots = [];

function write(root, path, content) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

function repo({
  sql = ["0000_init"],
  journal = [{ idx: 0, tag: "0000_init" }],
  snapshots = ["0000_snapshot.json"],
} = {}) {
  const root = mkdtempSync(join(tmpdir(), "check-migrations-"));
  roots.push(root);
  for (const tag of sql) {
    write(root, `apps/api/migrations/${tag}.sql`, "select 1;\n");
  }
  write(root, "apps/api/migrations/meta/_journal.json", JSON.stringify({ entries: journal }));
  for (const snapshot of snapshots) {
    write(root, `apps/api/migrations/meta/${snapshot}`, "{}\n");
  }
  return root;
}

const run = (root) => spawnSync(process.execPath, [script, root], { encoding: "utf8" });

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("the migration journal", () => {
  it("passes when every SQL file has a journal entry and a snapshot", () => {
    const result = run(
      repo({
        sql: ["0000_init", "0001_snapshots"],
        journal: [
          { idx: 0, tag: "0000_init" },
          { idx: 1, tag: "0001_snapshots" },
        ],
        snapshots: ["0000_snapshot.json", "0001_snapshot.json"],
      })
    );
    assert.equal(result.status, 0);
    assert.match(result.stdout, /2 migration\(s\) registered/);
  });

  it("fails when a SQL file is missing from the journal", () => {
    const result = run(repo({ sql: ["0000_init", "0001_extra"] }));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Migration SQL not in journal: 0001_extra\.sql/);
  });

  it("fails when a journal entry has no SQL file", () => {
    const result = run(
      repo({
        journal: [
          { idx: 0, tag: "0000_init" },
          { idx: 1, tag: "0001_missing" },
        ],
      })
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Journal entry missing SQL file: 0001_missing\.sql/);
  });

  it("fails when a journal entry has no snapshot", () => {
    const result = run(
      repo({
        journal: [
          { idx: 0, tag: "0000_init" },
          { idx: 1, tag: "0001_snapshots" },
        ],
        sql: ["0000_init", "0001_snapshots"],
        snapshots: ["0000_snapshot.json"],
      })
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Journal entry 0001_snapshots missing snapshot: 0001_snapshot\.json/);
  });
});
