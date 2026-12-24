import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "check-no-personal-data.mjs");
const roots = [];
const digest = (phrase) => createHash("sha256").update(phrase).digest("hex");

function write(root, path, content) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

function git(root, ...args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
}

function repo({ files = {}, hashes } = {}) {
  const root = mkdtempSync(join(tmpdir(), "personal-data-"));
  roots.push(root);
  write(
    root,
    "scripts/personal-data-hashes.json",
    JSON.stringify(hashes ?? [{ words: 2, sha256: digest("hidden employer") }], null, 2)
  );
  write(root, "README.md", "Public readme.\n");
  for (const [path, content] of Object.entries(files)) {
    write(root, path, content);
  }
  git(root, "init", "--quiet");
  git(root, "add", ".");
  return root;
}

function run(root, args = []) {
  return spawnSync(process.execPath, [script, root, ...args], { encoding: "utf8" });
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("the personal-data check", () => {
  it("passes when tracked files do not contain a hashed phrase", () => {
    const result = run(repo({ files: { "docs/ok.md": "Nothing private here.\n" } }));
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /No personal data phrases/);
  });

  it("fails and names the file when a hashed phrase appears", () => {
    const result = run(repo({ files: { "docs/leak.md": "Worked at Hidden Employer last year.\n" } }));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /docs\/leak\.md:1/);
    assert.match(result.stderr, /Personal data from mrashidi-data/);
  });

  it("skips the changelog, the lockfile, the hash list, and binary files", () => {
    const leak = "Hidden Employer\n";
    const result = run(
      repo({
        files: {
          "CHANGELOG.md": leak,
          "pnpm-lock.yaml": leak,
          "blob.bin": `prefix\0${leak}`,
        },
      })
    );
    assert.equal(result.status, 0, result.stderr);
  });

  it("writes phrase hashes from the data repo and drops public names and legal suffixes", () => {
    const root = repo();
    const data = mkdtempSync(join(tmpdir(), "personal-source-"));
    roots.push(data);
    write(data, "experience.json", JSON.stringify([{ company: "Acme GmbH" }, { company: "Notable Nomads" }]));
    write(data, "education.json", JSON.stringify([{ institution: "North School" }]));
    write(data, "projects.json", JSON.stringify([{ clientName: "River Co" }, { title: "No client" }]));
    write(data, "knowledge.json", JSON.stringify({ extraProjects: [{ title: "Side Tool" }] }));
    const result = run(root, ["--update", data]);
    assert.equal(result.status, 0, result.stderr);
    const stored = JSON.parse(readFileSync(join(root, "scripts/personal-data-hashes.json"), "utf8"));
    const hashes = stored.map((entry) => entry.sha256);
    assert.ok(hashes.includes(digest("acme gmbh")));
    assert.ok(hashes.includes(digest("acme")));
    assert.ok(hashes.includes(digest("north school")));
    assert.ok(hashes.includes(digest("river co")));
    assert.ok(hashes.includes(digest("river")));
    assert.ok(hashes.includes(digest("side tool")));
    assert.ok(!hashes.includes(digest("notable nomads")));
  });
});
