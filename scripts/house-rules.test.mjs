import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "house-rules.mjs");
const roots = [];
const files = {
  "house-rules.md": ".agents/house-rules.md",
  "project/cloud-session-start.sh": ".agents/cloud-session-start.sh",
  "project/hooks/format-on-edit.sh": ".agents/hooks/format-on-edit.sh",
  "project/hooks/guard-bash.sh": ".agents/hooks/guard-bash.sh",
  "project/hooks/post-compact.sh": ".agents/hooks/post-compact.sh",
};

function write(root, path, content) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

function git(root, ...args) {
  const result = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.test",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.test",
    },
  });
  assert.equal(result.status, 0, result.stderr);
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("house-rules sync", () => {
  it("copies the vendored files from a local checkout and writes the lock", () => {
    const checkout = mkdtempSync(join(tmpdir(), "house-rules-src-"));
    const dest = mkdtempSync(join(tmpdir(), "house-rules-dest-"));
    roots.push(checkout, dest);
    for (const from of Object.keys(files)) {
      write(checkout, from, `${from}\n`);
    }
    git(checkout, "init", "--quiet");
    git(checkout, "add", ".");
    git(checkout, "commit", "--quiet", "--message=rules");
    write(dest, ".agents/.keep", "");
    write(dest, ".agents/hooks/.keep", "");

    const result = spawnSync(process.execPath, [script, dest], {
      encoding: "utf8",
      env: { ...process.env, HOUSE_RULES_DIR: checkout },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Synced 5 house files from capo [0-9a-f]{7}/);
    for (const [from, to] of Object.entries(files)) {
      assert.equal(readFileSync(join(dest, to), "utf8"), `${from}\n`);
    }
    const lock = JSON.parse(readFileSync(join(dest, ".agents/house-rules.lock.json"), "utf8"));
    assert.equal(lock.source, "github.com/MRdevX/capo");
    assert.equal(lock.files[".agents/house-rules.md"], createHash("sha256").update("house-rules.md\n").digest("hex"));
  });
});
