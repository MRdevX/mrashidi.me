import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { stripVTControlCharacters } from "node:util";
import { checkCoverage } from "./coverage-check.mjs";
import { scripts } from "./coverage-platforms.mjs";

const API = "@mrashidi/api";
const floorsPath = "scripts/coverage-floors.json";

let root;

const gitEnv = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.test",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.test",
};
const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe", env: gitEnv });

function write(path, content) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), typeof content === "string" ? content : JSON.stringify(content));
}

function result(files) {
  const records = Object.entries(files).map(([path, { covered, total }]) =>
    [
      `SF:${path}`,
      ...Array.from({ length: total }, (_, line) => `DA:${line + 1},${line < covered ? 1 : 0}`),
      "end_of_record",
    ].join("\n")
  );
  write("apps/api/coverage/unit/lcov.info", records.join("\n"));
}

function check(options = {}) {
  const rows = [];
  const print = (row) => rows.push(stripVTControlCharacters(row));
  const ok = checkCoverage({ root, base: "main", names: [API], print, ...options });
  return { ok, output: rows.join("\n") };
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "coverage-check-"));
  write(".gitignore", "coverage\n");
  write("scripts/coverage-scope.json", {
    node: {
      [API]: { include: ["src/**/*.ts"], leftOut: { "**/*.test.ts": "tests" } },
    },
  });
  write(floorsPath, { node: { [API]: 80 } });
  write("apps/api/package.json", {
    name: API,
    scripts: { test: "vitest run" },
  });
  write("packages/README.md", "");
  write("apps/README.md", "");
  for (const name of ["plan", "user"]) {
    write(`apps/api/src/${name}.ts`, `export const ${name} = 1;\n`.repeat(10));
    write(`apps/api/src/${name}.test.ts`, `test ${name}`);
  }
  git("init", "--quiet", "--initial-branch=main");
  git("add", ".");
  git("commit", "--quiet", "--message=base");
  git("checkout", "--quiet", "-b", "feature");
  result({
    "src/plan.ts": { covered: 10, total: 10 },
    "src/user.ts": { covered: 6, total: 10 },
  });
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("the floor", () => {
  it("passes a workspace that meets it", () => {
    const { ok, output } = check();
    assert.ok(ok, output);
    assert.match(output, /✓ @mrashidi\/api +lines 80\.0%, floor 80/);
  });

  it("fails a workspace that drops below it and lists the file whose test went first", () => {
    rmSync(join(root, "apps/api/src/plan.test.ts"));
    result({
      "src/plan.ts": { covered: 7, total: 10 },
      "src/user.ts": { covered: 6, total: 10 },
    });
    const { ok, output } = check();
    assert.ok(!ok);
    assert.match(output, /✗ @mrashidi\/api +lines 65\.0%, floor 80/);
    assert.match(output, /first:\n {4}apps\/api\/src\/plan\.ts 70\.0% lines 8-10\n/);
  });

  it("fails when it is lowered by hand", () => {
    write(floorsPath, { node: { [API]: 79 } });
    const { ok, output } = check();
    assert.ok(!ok);
    assert.match(output, /lowered from 80 to 79, a floor only goes up/);
  });

  it("is checked even when no workspace ran", () => {
    write(floorsPath, { node: { [API]: 79 } });
    assert.ok(!check({ names: [] }).ok);
  });

  it("only hints when the workspace covers a full point more", () => {
    result({
      "src/plan.ts": { covered: 10, total: 10 },
      "src/user.ts": { covered: 8, total: 10 },
    });
    const { ok, output } = check();
    assert.ok(ok);
    assert.match(output, /@mrashidi\/api to 90\. Run pnpm test:coverage @mrashidi\/api --raise/);
  });

  it("goes up with --raise and never down", () => {
    result({
      "src/plan.ts": { covered: 10, total: 10 },
      "src/user.ts": { covered: 8, total: 10 },
    });
    assert.ok(check({ raise: true }).ok);
    assert.equal(JSON.parse(readFileSync(join(root, floorsPath))).node[API], 90);

    result({
      "src/plan.ts": { covered: 10, total: 10 },
      "src/user.ts": { covered: 1, total: 10 },
    });
    assert.ok(!check({ raise: true }).ok);
    assert.equal(JSON.parse(readFileSync(join(root, floorsPath))).node[API], 90);
  });
});

describe("a new source file", () => {
  const covered = {
    "src/plan.ts": { covered: 90, total: 90 },
    "src/user.ts": { covered: 90, total: 90 },
  };

  it("fails below 95% although the workspace meets its floor", () => {
    write("apps/api/src/goal.ts", "export const goal = 1;\n");
    result({ ...covered, "src/goal.ts": { covered: 0, total: 3 } });
    const { ok, output } = check();
    assert.ok(!ok);
    assert.match(output, /new files need 95%.*\n {4}apps\/api\/src\/goal\.ts 0\.0% lines 1-3/);
  });

  it("passes with its lines covered or with none to cover", () => {
    write("apps/api/src/goal.ts", "export const goal = 1;\n");
    write("apps/api/src/goal.types.ts", "export type Goal = string;\n");
    result({
      ...covered,
      "src/goal.ts": { covered: 3, total: 3 },
      "src/goal.types.ts": { covered: 0, total: 0 },
    });
    assert.ok(check().ok);
  });

  it("is not one that was only renamed", () => {
    renameSync(join(root, "apps/api/src/user.ts"), join(root, "apps/api/src/member.ts"));
    git("add", "--all");
    git("commit", "--quiet", "--message=rename");
    result({
      "src/plan.ts": { covered: 90, total: 90 },
      "src/member.ts": { covered: 90, total: 90 },
    });
    const { ok, output } = check();
    assert.ok(ok, output);
  });

  it("fails when the test run never reported it", () => {
    write("apps/api/src/goal.ts", "export const goal = 1;\n");
    const { ok, output } = check();
    assert.ok(!ok);
    assert.match(output, /missing from the coverage result:\n {4}apps\/api\/src\/goal\.ts/);
  });
});

describe("a workspace without complete results", () => {
  it("fails as not checked when a suite left no result", () => {
    rmSync(join(root, "apps/api/coverage/unit"), { recursive: true });
    const { ok, output } = check();
    assert.ok(!ok);
    assert.match(output, /✗ @mrashidi\/api not checked: no apps\/api\/coverage\/unit\/lcov\.info/);
    assert.doesNotMatch(output, /✓/);
  });

  it("is named as not checked when it was not part of the run", () => {
    const { ok, output } = check({ names: [] });
    assert.ok(ok);
    assert.match(output, /not checked, not in this run: @mrashidi\/api/);
    assert.doesNotMatch(output, /✓/);
  });

  it("is named as not checked when --present finds no report", () => {
    rmSync(join(root, "apps/api/coverage/unit"), { recursive: true });
    const { ok, output } = check({ names: undefined, present: true });
    assert.ok(ok, output);
    assert.match(output, /not checked, not in this run: @mrashidi\/api/);
  });
});

it("says so when this commit is the base, because then no committed change can show", () => {
  assert.match(check({ base: "HEAD" }).output, /compared with HEAD at \w{9}, which is this commit/);
  write("apps/api/src/goal.ts", "export const goal = 1;\n");
  git("add", ".");
  git("commit", "--quiet", "--message=goal");
  assert.doesNotMatch(check().output, /which is this commit/);
});

it("stops when the base is not in the clone", () => {
  assert.throws(() => check({ base: "origin/main" }), /no common commit with origin\/main/);
});

describe("the repo scripts", () => {
  const checkScripts = (options) => check({ platform: scripts, names: undefined, base: "HEAD", ...options });

  function lcov(files) {
    const records = Object.entries(files).map(([path, { covered, total }]) =>
      [
        `SF:${path}`,
        "BRDA:1,0,0,1",
        ...Array.from({ length: total }, (_, line) => `DA:${line + 1},${line < covered ? 1 : 0}`),
        "end_of_record",
      ].join("\n")
    );
    write("coverage/scripts/lcov.info", records.join("\n"));
  }

  beforeEach(() => {
    write("scripts/coverage-scope.json", {
      node: {
        [API]: { include: ["src/**/*.ts"], leftOut: { "**/*.test.ts": "tests" } },
      },
      scripts: {
        include: ["scripts/**/*.mjs", "infra/**/*.mjs"],
        leftOut: { "**/*.test.mjs": "tests" },
      },
    });
    write(floorsPath, { node: { [API]: 80 }, scripts: { scripts: 40 } });
    write("scripts/deploy.mjs", "deploy();\n");
    write("scripts/lib/plan.mjs", "export const plan = 1;\n");
    write("scripts/lib/plan.test.mjs", "test plan");
    write("infra/seed.mjs", "seed();\n");
    git("add", ".");
    git("commit", "--quiet", "--message=scripts");
    lcov({
      "scripts/deploy.mjs": { covered: 0, total: 5 },
      "scripts/lib/plan.mjs": { covered: 10, total: 10 },
      "infra/seed.mjs": { covered: 0, total: 10 },
    });
  });

  it("share one floor with infra, count at 0% without a test and give no branch number", () => {
    const { ok, output } = checkScripts();
    assert.ok(ok, output);
    assert.match(output, /✓ scripts +lines 40\.0%, floor 40$/);
  });

  it("fail below the floor and list the scripts without a test", () => {
    write(floorsPath, { node: { [API]: 80 }, scripts: { scripts: 41 } });
    const { ok, output } = checkScripts();
    assert.ok(!ok);
    assert.match(output, /\n {4}infra\/seed\.mjs 0\.0% lines 1-10\n {4}scripts\/deploy\.mjs 0\.0%/);
  });

  it("fail on a new script without a test", () => {
    write("scripts/release.mjs", "release();\n");
    lcov({
      "scripts/deploy.mjs": { covered: 0, total: 5 },
      "scripts/lib/plan.mjs": { covered: 90, total: 90 },
      "infra/seed.mjs": { covered: 0, total: 10 },
      "scripts/release.mjs": { covered: 0, total: 1 },
    });
    const { ok, output } = checkScripts();
    assert.ok(!ok);
    assert.match(output, /new files need 95%.*\n {4}scripts\/release\.mjs 0\.0% lines 1/);
  });

  it("fail when the run did not measure one of them", () => {
    lcov({ "scripts/lib/plan.mjs": { covered: 10, total: 10 } });
    const { ok, output } = checkScripts();
    assert.ok(!ok);
    assert.match(output, /missing from the coverage result:\n {4}infra\/seed\.mjs/);
  });

  it("keep a scripts floor from being lowered in a Node run too", () => {
    write(floorsPath, { node: { [API]: 80 }, scripts: { scripts: 39 } });
    const { ok, output } = check({ base: "HEAD" });
    assert.ok(!ok);
    assert.match(output, /scripts scripts: lowered from 40 to 39/);
  });
});
