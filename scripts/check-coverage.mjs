#!/usr/bin/env node
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { checkCoverage } from "./lib/coverage-check.mjs";
import { platforms } from "./lib/coverage-platforms.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: "string", default: "origin/main" },
    raise: { type: "boolean", default: false },
    present: { type: "boolean", default: false },
    platform: { type: "string", default: "node" },
  },
});

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const platform = platforms.find(({ key }) => key === values.platform);
if (!platform) {
  console.error(`No such platform: ${values.platform}. Pick from ${platforms.map(({ key }) => key).join(", ")}.`);
  process.exit(2);
}
const names = platform.key === "node" && positionals.length > 0 ? positionals : undefined;
if (!checkCoverage({ root, ...values, platform, names })) {
  process.exit(1);
}
