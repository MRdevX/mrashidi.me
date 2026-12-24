import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { testCoverage } from "./test-coverage.mjs";

const roots = [];

function write(root, path, content) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), typeof content === "string" ? content : JSON.stringify(content));
}

function repo() {
  const root = mkdtempSync(join(tmpdir(), "test-coverage-"));
  roots.push(root);
  write(root, "apps/web/package.json", { name: "@mrashidi/web", scripts: { test: "vitest run" } });
  write(root, "packages/types/package.json", { name: "@mrashidi/types", scripts: { test: "vitest run" } });
  write(root, "apps/api/package.json", { name: "@mrashidi/api", scripts: { test: "node --test" } });
  write(root, "node_modules/.bin/turbo", "");
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("the coverage runner", () => {
  it("rejects a workspace it does not know", () => {
    const status = testCoverage({
      root: repo(),
      args: ["@mrashidi/missing"],
      run: () => ({ status: 0 }),
      check: () => true,
    });
    assert.equal(status, 2);
  });

  it("returns the test status when the suite fails and does not judge floors", () => {
    let checked = false;
    const status = testCoverage({
      root: repo(),
      args: ["--gate"],
      run: (_bin, args) => {
        assert.deepEqual(args.slice(0, 3), ["run", "typecheck", "test"]);
        return { status: 7 };
      },
      check: () => {
        checked = true;
        return true;
      },
    });
    assert.equal(status, 7);
    assert.equal(checked, false);
  });

  it("filters to the named workspace and raises its floor when asked", () => {
    const calls = [];
    const status = testCoverage({
      root: repo(),
      args: ["@mrashidi/web", "--raise", "--base", "main"],
      run: (_bin, args, options) => {
        calls.push({ args, coverage: options.env.MRASHIDI_COVERAGE });
        return { status: 0 };
      },
      check: (options) => {
        calls.push(options);
        return true;
      },
    });
    assert.equal(status, 0);
    assert.deepEqual(calls[0].args, ["run", "test", "--filter=@mrashidi/web"]);
    assert.equal(calls[0].coverage, "1");
    assert.equal(calls[1].raise, true);
    assert.deepEqual(calls[1].names, ["@mrashidi/web"]);
    assert.equal(calls[1].base, "main");
  });

  it("marks workspaces as present-only when an affected run named none", () => {
    let present;
    const status = testCoverage({
      root: repo(),
      args: ["--affected"],
      run: (_bin, args) => {
        assert.ok(args.includes("--filter=...[origin/main]"));
        return { status: 0 };
      },
      check: (options) => {
        present = options.present;
        return false;
      },
    });
    assert.equal(status, 1);
    assert.equal(present, true);
  });
});
