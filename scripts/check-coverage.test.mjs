import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { it } from "node:test";

const script = resolve(import.meta.dirname, "check-coverage.mjs");
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

it("names the platforms to pick from when it does not know one", () => {
  const { status, stderr } = run("--platform=windows");
  assert.equal(status, 2);
  assert.match(stderr, /No such platform: windows\. Pick from node, scripts\./);
});

it("fails and says what to fetch when the base is not in the clone", () => {
  const { status, stderr } = run("--platform=scripts", "--base=origin/no-such-branch");
  assert.equal(status, 1);
  assert.match(stderr, /no common commit with origin\/no-such-branch; fetch it with its history/);
});
