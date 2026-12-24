#!/usr/bin/env node
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { checkCoverage } from "./lib/coverage-check.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: "string", default: "origin/main" },
    raise: { type: "boolean", default: false },
    present: { type: "boolean", default: false },
  },
});

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const names = positionals.length > 0 ? positionals : undefined;
if (!checkCoverage({ root, ...values, names })) {
  process.exit(1);
}
