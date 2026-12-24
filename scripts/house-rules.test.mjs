import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";

const root = resolve(import.meta.dirname, "..");
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));

describe("house-rules", () => {
  it("fails when the checkout has no house-rules CLI", () => {
    const checkout = mkdtempSync(join(tmpdir(), "house-rules-empty-"));
    const result = spawnSync(process.execPath, [resolve(root, "scripts/house-rules.mjs"), "sync"], {
      cwd: root,
      encoding: "utf8",
      env: { ...env, HOUSE_RULES_DIR: checkout },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /has no tools\/cli\/house-rules.mjs/);
  });

  it("runs the CLI from HOUSE_RULES_DIR", () => {
    const checkout = mkdtempSync(join(tmpdir(), "house-rules-cli-"));
    mkdirSync(join(checkout, "tools/cli"), { recursive: true });
    writeFileSync(join(checkout, "tools/cli/house-rules.mjs"), 'console.log(process.argv.slice(2).join(" "));\n');
    const result = spawnSync(process.execPath, [resolve(root, "scripts/house-rules.mjs"), "install", "--dry"], {
      cwd: root,
      encoding: "utf8",
      env: { ...env, HOUSE_RULES_DIR: checkout },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /install --dry/);
  });

  it("clones HOUSE_RULES_REPO when the checkout is missing", () => {
    const source = mkdtempSync(join(tmpdir(), "house-rules-src-"));
    mkdirSync(join(source, "tools/cli"), { recursive: true });
    writeFileSync(join(source, "tools/cli/house-rules.mjs"), 'console.log(process.argv.slice(2).join(" "));\n');
    spawnSync("git", ["init"], { cwd: source, env });
    spawnSync("git", ["config", "user.email", "scripts@example.test"], { cwd: source, env });
    spawnSync("git", ["config", "user.name", "scripts"], { cwd: source, env });
    spawnSync("git", ["add", "."], { cwd: source, env });
    spawnSync("git", ["commit", "-m", "init"], { cwd: source, env });
    const checkout = join(mkdtempSync(join(tmpdir(), "house-rules-clone-")), "checkout");
    const result = spawnSync(process.execPath, [resolve(root, "scripts/house-rules.mjs"), "sync"], {
      cwd: root,
      encoding: "utf8",
      env: { ...env, HOUSE_RULES_DIR: checkout, HOUSE_RULES_REPO: source },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /sync --project=/);
  });
});
