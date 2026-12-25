#!/usr/bin/env node
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DECISION_RECORD = /^\d{4}-.+\.md$/;

export function countCapo(checkout) {
  const entries = (folder) => readdirSync(join(checkout, folder), { withFileTypes: true });
  return {
    skills: entries("skills").filter((entry) => existsSync(join(checkout, "skills", entry.name, "SKILL.md"))).length,
    agents: entries("agents").filter((entry) => entry.name.endsWith(".md")).length,
    decisionRecords: entries("docs/decisions").filter((entry) => DECISION_RECORD.test(entry.name)).length,
  };
}

export function syncCapoCounts({ checkout, target }) {
  const counts = countCapo(checkout);
  const empty = Object.entries(counts)
    .filter(([, count]) => count === 0)
    .map(([name]) => name);
  if (empty.length > 0) {
    throw new Error(`${checkout} has no ${empty.join(", ")}; is it a capo checkout?`);
  }
  writeFileSync(target, `${JSON.stringify(counts, null, 2)}\n`);
  return counts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const counts = syncCapoCounts({
    checkout: process.env.HOUSE_RULES_DIR ?? join(homedir(), ".house-rules"),
    target: join(root, "apps/web/src/features/capo/capo.counts.json"),
  });
  console.log(`capo counts: ${JSON.stringify(counts)}`);
}
