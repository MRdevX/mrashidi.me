#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import { dirname, extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] ? process.argv[2] : dirname(dirname(fileURLToPath(import.meta.url)));
const webSrc = join(root, "apps/web/src");
const featuresRoot = join(webSrc, "features");
const SOURCE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs"]);
const PUBLIC_REST = new Set(["", "index", "server", "server/index", "terminal", "terminal/index"]);
const IMPORT_RE =
  /(?:from\s+|import\s*\(\s*|export\s+\*\s+from\s+|export\s+\{[^}]*\}\s+from\s+|require\s*\(\s*)["'](@\/features\/[^"']+)["']/g;

const errors = [];

function owningFeature(file) {
  const rel = relative(featuresRoot, file);
  if (!rel || rel.startsWith("..") || rel.startsWith(`..${sep}`)) {
    return null;
  }
  return rel.split(sep)[0] ?? null;
}

function publicRest(specifier) {
  const match = specifier.match(/^@\/features\/([^/]+)(?:\/(.*))?$/);
  if (!match) {
    return null;
  }
  const rest = (match[2] ?? "").replace(/\.(tsx?|jsx?|mjs)$/, "");
  return { feature: match[1], rest };
}

function isPublicEntry(rest) {
  return PUBLIC_REST.has(rest);
}

async function walk(dir, files) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") {
        continue;
      }
      await walk(path, files);
      continue;
    }
    if (SOURCE_EXT.has(extname(entry.name))) {
      files.push(path);
    }
  }
}

const files = [];
await walk(webSrc, files);

for (const file of files) {
  const importer = owningFeature(file);
  const content = await readFile(file, "utf8");
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    IMPORT_RE.lastIndex = 0;
    for (const match of line.matchAll(IMPORT_RE)) {
      const parsed = publicRest(match[1]);
      if (!parsed) {
        continue;
      }
      if (importer === parsed.feature) {
        continue;
      }
      if (isPublicEntry(parsed.rest)) {
        continue;
      }
      errors.push(
        `${relative(root, file)}:${i + 1}: cross-slice deep import ${match[1]} (use @/features/${parsed.feature}, /server, or /terminal)`
      );
    }
  }
}

if (errors.length > 0) {
  console.error("Structure check failed:\n");
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
  process.exit(1);
}

console.log(`Structure OK (${files.length} files, public feature entries only).`);
