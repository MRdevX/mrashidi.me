#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { checkCoverage } from "./lib/coverage-check.mjs";
import { node } from "./lib/coverage-platforms.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function testCoverage({
  root: repo = root,
  args = process.argv.slice(2),
  run = spawnSync,
  check = checkCoverage,
} = {}) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      base: { type: "string", default: "origin/main" },
      raise: { type: "boolean", default: false },
      gate: { type: "boolean", default: false },
      affected: { type: "boolean", default: false },
    },
  });

  const modules = node.modules(repo);
  const known = modules.map(({ name }) => name);
  const unknown = positionals.filter((name) => !known.includes(name));
  if (unknown.length > 0) {
    console.error(`No such workspace: ${unknown.join(", ")}. Pick from ${known.join(", ")}.`);
    return 2;
  }

  for (const { dir } of modules) {
    rmSync(resolve(repo, dir, "coverage"), { recursive: true, force: true });
  }

  const turbo = resolve(repo, "node_modules/.bin/turbo");
  const tasks = values.gate ? ["typecheck", "test"] : ["test"];
  const filters = [];
  if (values.affected) {
    filters.push(`--filter=...[${values.base}]`);
  }
  if (positionals.length > 0) {
    filters.push(...positionals.map((name) => `--filter=${name}`));
  }

  const tests = run(turbo, ["run", ...tasks, ...filters], {
    cwd: repo,
    stdio: "inherit",
    env: { ...process.env, MRASHIDI_COVERAGE: "1" },
  });
  if (tests.status !== 0) {
    return tests.status ?? 1;
  }

  const names = positionals.length > 0 ? positionals : undefined;
  const present = values.affected && positionals.length === 0;
  const passed = check({
    root: repo,
    base: values.base,
    names,
    present,
    raise: values.raise,
  });
  return passed ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = testCoverage();
}
