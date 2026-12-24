#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] ? process.argv[2] : dirname(dirname(fileURLToPath(import.meta.url)));
const repo = process.env.HOUSE_RULES_REPO ?? "git@github.com:MRdevX/capo.git";
const checkout = process.env.HOUSE_RULES_DIR ?? join(homedir(), ".house-rules");
const lockPath = ".agents/house-rules.lock.json";

const files = {
  "house-rules.md": ".agents/house-rules.md",
  "project/cloud-session-start.sh": ".agents/cloud-session-start.sh",
  "project/hooks/format-on-edit.sh": ".agents/hooks/format-on-edit.sh",
  "project/hooks/guard-bash.sh": ".agents/hooks/guard-bash.sh",
  "project/hooks/post-compact.sh": ".agents/hooks/post-compact.sh",
};

if (!existsSync(checkout)) {
  execFileSync("git", ["clone", "--quiet", repo, checkout], { stdio: "inherit" });
} else if (!process.env.HOUSE_RULES_DIR) {
  execFileSync("git", ["-C", checkout, "pull", "--quiet", "--ff-only"], { stdio: "inherit" });
}

const hashes = {};
for (const [from, to] of Object.entries(files)) {
  copyFileSync(join(checkout, from), join(root, to));
  hashes[to] = createHash("sha256")
    .update(readFileSync(join(root, to)))
    .digest("hex");
}

const commit = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const lock = { source: "github.com/MRdevX/capo", commit, files: hashes };
writeFileSync(join(root, lockPath), `${JSON.stringify(lock, null, 2)}\n`);
console.log(`Synced ${Object.keys(files).length} house files from capo ${commit.slice(0, 7)}.`);
