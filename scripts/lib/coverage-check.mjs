import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { floorProblems, inScope, judge, percent, ranges, reachableFloor, TARGET } from "./coverage.mjs";
import {
  changesSince,
  FLOORS_PATH,
  floorsAt,
  headCommit,
  mergeBase,
  readFloors,
  sourceFiles,
} from "./coverage-base.mjs";
import { node, platforms } from "./coverage-platforms.mjs";
import { bold, dim, green, red, yellow } from "./ui.mjs";

const SCOPE_PATH = "scripts/coverage-scope.json";

const readJson = (root, path) => JSON.parse(readFileSync(resolve(root, path), "utf8"));
const shown = (value) => `${(Math.floor(value * 10) / 10).toFixed(1)}%`;

function describeFile({ path, lines, missing }, dir) {
  return `    ${join(dir, path)} ${shown(lines)} ${dim(`lines ${ranges(missing)}`)}`;
}

function describeModule({ name, dir }, floor, result) {
  const mark = result.ok ? green("✓") : red("✗");
  const branches = result.branches === undefined ? "" : ` ${dim(`branches ${shown(result.branches)}`)}`;
  const rows = [
    `${mark} ${bold(name.padEnd(20))} lines ${shown(result.lines)}, floor ${floor ?? "missing"}${branches}`,
  ];
  if (result.belowFloor && floor !== undefined) {
    rows.push(`  below its floor of ${floor}%; files under ${TARGET}%, changed ones first:`);
    rows.push(...result.files.map((file) => describeFile(file, dir)));
  }
  if (result.newFiles.length > 0) {
    rows.push(`  new files need ${TARGET}% of their lines covered:`);
    rows.push(...result.newFiles.map((file) => describeFile(file, dir)));
  }
  if (result.unmeasured.length > 0) {
    rows.push("  source files missing from the coverage result:");
    rows.push(...result.unmeasured.map((path) => `    ${join(dir, path)}`));
  }
  return rows;
}

function describeBase(root, base, commit) {
  const compared = `compared with ${base} at ${commit.slice(0, 9)}`;
  return headCommit(root) === commit
    ? `${compared}, which is this commit: only uncommitted changes can lower a floor or add a file`
    : compared;
}

function workspaceScope(scope, platform, name) {
  return platform.key === "node" ? scope[name] : scope;
}

export function checkCoverage({
  root,
  base,
  names,
  present = false,
  raise = false,
  print = console.log,
  platform = node,
}) {
  const { key } = platform;
  const scope = readJson(root, SCOPE_PATH)[key];
  const files = sourceFiles(root);
  const modules = platform.modules(root, files);
  const commit = mergeBase(root, base);
  const floors = readFloors(root);
  floors[key] ??= {};
  const { added, changed } = changesSince(root, commit);
  const notChecked = [];
  const raisable = [];
  let ok = true;

  print(dim(describeBase(root, base, commit)));
  for (const module of modules) {
    const { name, dir, results } = module;
    if (names && !names.includes(name)) {
      notChecked.push(name);
      continue;
    }
    if (present && results.every((path) => !existsSync(resolve(root, path)))) {
      notChecked.push(name);
      continue;
    }
    const absent = results.filter((path) => !existsSync(resolve(root, path)));
    if (absent.length > 0) {
      ok = false;
      print(`${red("✗")} ${bold(name)} not checked: no ${absent.join(" and no ")}`);
      continue;
    }
    const prefix = dir === "." ? "" : `${dir}/`;
    const inModule = (paths) =>
      paths.filter((path) => path.startsWith(prefix)).map((path) => path.slice(prefix.length));
    const currentScope = workspaceScope(scope, platform, name);
    if (!currentScope) {
      ok = false;
      print(`${red("✗")} ${bold(name)} has tests but no coverage scope`);
      continue;
    }
    const sources = inModule(files).filter((path) => inScope(path, currentScope));
    const report = platform.read(root, module, sources);
    if (raise) {
      const reachable = reachableFloor(percent([...report.values()].map((file) => file.lines)));
      floors[key][name] = Math.max(floors[key][name] ?? 0, reachable);
    }
    const result = judge({
      report,
      floor: floors[key][name],
      sources,
      added: inModule(added),
      changed: inModule(changed),
    });
    ok &&= result.ok;
    if (result.canRaiseTo) {
      raisable.push({ name, to: result.canRaiseTo });
    }
    for (const row of describeModule(module, floors[key][name], result)) {
      print(row);
    }
  }

  if (raise) {
    writeFileSync(resolve(root, FLOORS_PATH), `${JSON.stringify(floors, null, 2)}\n`);
  }

  const baseFloors = floorsAt(root, commit);
  const problems = platforms.flatMap((each) =>
    floorProblems(
      floors[each.key] ?? {},
      baseFloors[each.key] ?? {},
      each.modules(root, files).map(({ name }) => name)
    ).map((problem) => `${each.key} ${problem}`)
  );
  for (const problem of problems) {
    print(`${red("✗")} ${FLOORS_PATH}: ${problem}`);
  }
  if (notChecked.length > 0) {
    print(dim(`- not checked, not in this run: ${notChecked.join(", ")}`));
  }
  if (raisable.length > 0) {
    const list = raisable.map(({ name, to }) => `${name} to ${to}`).join(", ");
    const command = platform.raiseCommand(raisable.map(({ name }) => name));
    print(`${yellow("!")} floors that can go up: ${list}. Run ${bold(command)}`);
  }
  return ok && problems.length === 0;
}
