import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { countCapo, syncCapoCounts } from "./sync-capo-counts.mjs";

const script = join(dirname(fileURLToPath(import.meta.url)), "sync-capo-counts.mjs");
const roots = [];

function checkout(files) {
  const root = mkdtempSync(join(tmpdir(), "sync-capo-counts-"));
  roots.push(root);
  for (const folder of ["skills", "agents", "docs/decisions"]) {
    mkdirSync(join(root, folder), { recursive: true });
  }
  for (const path of files) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), "");
  }
  return root;
}

const capo = () =>
  checkout([
    "skills/plan/SKILL.md",
    "skills/build/SKILL.md",
    "skills/build/references/notes.md",
    "skills/README.md",
    "agents/paulie.md",
    "agents/icon.png",
    "docs/decisions/0001-first.md",
    "docs/decisions/0002-second.md",
    "docs/decisions/README.md",
    "docs/decisions/_template.md",
  ]);

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("sync-capo-counts", () => {
  it("counts skill folders, agent files and numbered decision records only", () => {
    assert.deepEqual(countCapo(capo()), { skills: 2, agents: 1, decisionRecords: 2 });
  });

  it("writes the counts as formatted JSON", () => {
    const root = capo();
    const target = join(root, "counts.json");
    syncCapoCounts({ checkout: root, target });
    assert.equal(readFileSync(target, "utf8"), '{\n  "skills": 2,\n  "agents": 1,\n  "decisionRecords": 2\n}\n');
  });

  it("refuses a checkout that has no skills, so a broken clone never zeroes the site", () => {
    const root = checkout(["agents/paulie.md", "docs/decisions/0001-first.md"]);
    assert.throws(() => syncCapoCounts({ checkout: root, target: join(root, "counts.json") }), /no skills/);
  });

  it("reads the checkout from HOUSE_RULES_DIR when run as a command", () => {
    const result = spawnSync(process.execPath, [script], {
      env: { ...process.env, HOUSE_RULES_DIR: join(tmpdir(), "sync-capo-counts-missing") },
      encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /sync-capo-counts-missing/);
  });
});
