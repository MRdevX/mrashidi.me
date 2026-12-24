#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const repo = process.env.HOUSE_RULES_REPO ?? "https://github.com/MRdevX/capo.git";
const checkout = process.env.HOUSE_RULES_DIR ?? join(homedir(), ".house-rules");
const [command = "sync", ...args] = process.argv.slice(2);

if (!existsSync(checkout)) {
  execFileSync("git", ["clone", "--quiet", repo, checkout], { stdio: "inherit" });
} else if (!process.env.HOUSE_RULES_DIR) {
  try {
    execFileSync("git", ["-C", checkout, "pull", "--quiet", "--ff-only"], { stdio: "inherit" });
  } catch {
    console.error(`house-rules: could not update ${checkout}; running the copy already there`);
  }
}

const cli = ["tools/cli/house-rules.mjs", "bin/house-rules.mjs"]
  .map((path) => join(checkout, path))
  .find((path) => existsSync(path));
if (!cli) {
  console.error(`house-rules: ${checkout} has no tools/cli/house-rules.mjs; remove it and rerun to clone again`);
  process.exit(1);
}
const projectArgs = command === "sync" ? [`--project=${root}`] : [];
execFileSync(process.execPath, [cli, command, ...projectArgs, ...args], { stdio: "inherit" });
