import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import scope from "../coverage-scope.json" with { type: "json" };

const { name } = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8"));
const workspace = scope.node[name];

if (!workspace) {
  throw new Error(`${name} has no coverage scope in scripts/coverage-scope.json`);
}

export const coverage = {
  enabled: process.env.MRASHIDI_COVERAGE === "1",
  provider: "v8",
  include: workspace.include,
  exclude: Object.keys(workspace.leftOut),
  reporter: ["lcovonly"],
  reportsDirectory: "coverage/unit",
};
