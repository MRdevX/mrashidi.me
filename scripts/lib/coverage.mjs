import { matchesGlob } from "node:path";

export const TARGET = 95;

const LISTED_FILES = 10;
const LISTED_RANGES = 8;

export const emptyFile = () => ({ lines: new Map(), branches: new Map() });

export function parseLcov(text) {
  const files = new Map();
  let file;
  let branchesOnLine;
  for (const row of text.split("\n")) {
    const colon = row.indexOf(":");
    const tag = row.slice(0, colon);
    const value = row.slice(colon + 1);
    if (tag === "SF") {
      file = emptyFile();
      branchesOnLine = new Map();
      files.set(value, file);
    } else if (tag === "DA") {
      const [line, hits] = value.split(",").map(Number);
      file.lines.set(line, hits > 0);
    } else if (tag === "BRDA") {
      const [line, , , hits] = value.split(",").map(Number);
      const position = branchesOnLine.get(line) ?? 0;
      branchesOnLine.set(line, position + 1);
      file.branches.set(`${line}:${position}`, hits > 0);
    }
  }
  return files;
}

function mergeHits(into, from) {
  for (const [key, hit] of from) {
    into.set(key, hit || into.get(key) === true);
  }
}

export function mergeReports(reports) {
  const merged = new Map();
  for (const report of reports) {
    for (const [path, { lines, branches }] of report) {
      if (!merged.has(path)) {
        merged.set(path, emptyFile());
      }
      mergeHits(merged.get(path).lines, lines);
      mergeHits(merged.get(path).branches, branches);
    }
  }
  return merged;
}

export function percent(hitMaps) {
  let covered = 0;
  let total = 0;
  for (const hits of hitMaps) {
    total += hits.size;
    for (const hit of hits.values()) {
      if (hit) {
        covered += 1;
      }
    }
  }
  return total === 0 ? 100 : (covered / total) * 100;
}

export function reachableFloor(lines) {
  return Math.min(TARGET, Math.floor(lines));
}

function matches(path, pattern) {
  return path === pattern || matchesGlob(path, pattern);
}

export function inScope(path, { include, leftOut }) {
  return (
    include.some((pattern) => matches(path, pattern)) && !Object.keys(leftOut).some((pattern) => matches(path, pattern))
  );
}

function subject(path) {
  return path.replace(/((?:^|\/)[^/.]+?)(Tests?)?\.[^/]*$/, "$1");
}

function shortFiles(report, changed) {
  const touched = new Set(changed.map(subject));
  return [...report]
    .map(([path, { lines }]) => ({
      path,
      lines: percent([lines]),
      missing: [...lines].filter(([, hit]) => !hit).map(([line]) => line),
      touched: touched.has(subject(path)),
    }))
    .filter((file) => file.lines < TARGET)
    .sort((a, b) => b.touched - a.touched || b.missing.length - a.missing.length);
}

export function judge({ report, floor, sources, added, changed }) {
  const lines = percent([...report.values()].map((file) => file.lines));
  const branchHits = [...report.values()].map((file) => file.branches);
  const short = shortFiles(report, changed);
  const addedFiles = new Set(added);
  const belowFloor = floor === undefined || lines < floor;
  const newFiles = short.filter((file) => addedFiles.has(file.path));
  const unmeasured = sources.filter((path) => !report.has(path));
  return {
    lines,
    branches: branchHits.some(({ size }) => size > 0) ? percent(branchHits) : undefined,
    belowFloor,
    newFiles,
    unmeasured,
    files: belowFloor ? short.slice(0, LISTED_FILES) : [],
    canRaiseTo: !belowFloor && reachableFloor(lines) > floor ? reachableFloor(lines) : undefined,
    ok: !belowFloor && newFiles.length === 0 && unmeasured.length === 0,
  };
}

export function floorProblems(floors, baseFloors, names) {
  const problems = [];
  for (const name of names) {
    if (floors[name] === undefined) {
      problems.push(`${name} has tests but no floor`);
    }
  }
  for (const [name, floor] of Object.entries(floors)) {
    if (!names.includes(name)) {
      problems.push(`${name} has a floor but no tests`);
    }
    if (!Number.isInteger(floor) || floor < 0 || floor > TARGET) {
      problems.push(`${name}: ${floor} is not a whole number from 0 to ${TARGET}`);
    }
    if (floor < baseFloors[name]) {
      problems.push(`${name}: lowered from ${baseFloors[name]} to ${floor}, a floor only goes up`);
    }
  }
  return problems;
}

export function ranges(lines) {
  const spans = [];
  for (const line of [...lines].sort((a, b) => a - b)) {
    const last = spans.at(-1);
    if (last?.end === line - 1) {
      last.end = line;
    } else {
      spans.push({ start: line, end: line });
    }
  }
  const shown = spans.slice(0, LISTED_RANGES).map(({ start, end }) => (start === end ? `${start}` : `${start}-${end}`));
  const more = spans.length - shown.length;
  return `${shown.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
}
