import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const repo = resolve(import.meta.dirname, "../..");
const moduleUrl = new URL("./vitest-coverage.mjs", import.meta.url).href;

function load(cwd, env = {}) {
  return spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { coverage } from ${JSON.stringify(moduleUrl)}; process.stdout.write(JSON.stringify(coverage));`,
    ],
    { cwd, encoding: "utf8", env: { ...process.env, ...env } }
  );
}

describe("Vitest coverage settings", () => {
  it("stays off unless the gate asks, and then writes lcov for the workspace scope", () => {
    const idle = load(resolve(repo, "apps/web"));
    assert.equal(idle.status, 0, idle.stderr);
    assert.equal(JSON.parse(idle.stdout).enabled, false);

    const gated = load(resolve(repo, "apps/web"), { MRASHIDI_COVERAGE: "1" });
    assert.equal(gated.status, 0, gated.stderr);
    const coverage = JSON.parse(gated.stdout);
    assert.equal(coverage.enabled, true);
    assert.equal(coverage.provider, "v8");
    assert.ok(coverage.include.includes("src/**/*.{ts,tsx,js,jsx,mjs}"));
    assert.deepEqual(coverage.reporter, ["lcovonly"]);
  });

  it("fails when the workspace has no coverage scope", () => {
    const result = load(repo);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /mrashidi.me has no coverage scope/);
  });
});
