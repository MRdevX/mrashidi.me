import { existsSync, readdirSync, readFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { mergeReports, parseLcov } from "./coverage.mjs";

const readText = (root, path) => readFileSync(resolve(root, path), "utf8");

function vitestWorkspaces(root) {
  return ["apps", "packages"]
    .flatMap((group) => readdirSync(resolve(root, group)).map((name) => `${group}/${name}`))
    .filter((dir) => existsSync(resolve(root, dir, "package.json")))
    .map((dir) => {
      const { name, scripts = {} } = JSON.parse(readText(root, `${dir}/package.json`));
      const results = scripts.test?.includes("vitest") ? [`${dir}/coverage/unit/lcov.info`] : [];
      return { name, dir, results };
    })
    .filter(({ results }) => results.length > 0);
}

function workspacePath(root, dir, reported) {
  if (!isAbsolute(reported)) {
    return reported.replace(/^\.\//, "");
  }
  return relative(resolve(root, dir), reported);
}

function readNode(root, { dir, results }, sources) {
  const measured = mergeReports(results.map((path) => parseLcov(readText(root, path))));
  const report = new Map();
  for (const [reported, file] of measured) {
    report.set(workspacePath(root, dir, reported), file);
  }
  if (!sources) {
    return report;
  }
  return new Map(sources.filter((path) => report.has(path)).map((path) => [path, report.get(path)]));
}

export const node = {
  key: "node",
  modules: vitestWorkspaces,
  read: readNode,
  raiseCommand: (names) => `pnpm test:coverage ${names.join(" ")} --raise`,
};

export const platforms = [node];
