#!/usr/bin/env node
// Finds drift between what the Project facts and local rules say and what the repo is.
// Usage: facts-check.mjs [extra-facts-file.md ...]
//
// Reads AGENTS.md / CLAUDE.md / CLAUDE.local.md of the repo's main checkout and of its parent
// folder, the files passed as arguments, and .claude/rules/*.md, then checks:
//   paths     every `token` that looks like a path exists (repo root, the file's folder, the end of
//             a tracked path for one written relative to a package, ~ expanded;
//             a glob or <placeholder> is checked up to its last fixed folder; an absolute path
//             outside the home folder is taken for a route and skipped)
//   globs     every `paths:` glob in a rule file's frontmatter matches a tracked file
//   commands  every `yarn x`, `pnpm x`, `npm run x`, `make x` is a package.json script or a Makefile
//             target, when that file exists (a bare name that may be a binary is not checked)
//   map       with a Service map fact: every Source path exists and every key a row names has a
//             row in a Key table (a column holds keys when at least half of its `tokens` outside
//             brackets are keys; a path in another repo, written `other/path` or other `path`, is
//             checked in the sibling folder of that name when it exists, else listed as not checked)
// Prints `file:line: <what is stale>` per problem, then `facts-check: <n> stale, <m> not checked`.
// Exit 0: clean. 1: stale entries found. 2: nothing to check (no facts or rule file found).
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkCommands, projectCommands } from './facts-checks/commands.mjs';
import { checkGlobs } from './facts-checks/globs.mjs';
import { checkMap } from './facts-checks/map.mjs';
import { checkPaths } from './facts-checks/paths.mjs';
import { factFiles, git, isDir, isFile, mainRoot, serviceMapPath } from './lib/facts.mjs';

const root = mainRoot('.');
const parent = dirname(root);
const home = process.env.HOME ?? homedir();
const isRepo = git(root, 'rev-parse', '--git-dir') !== null;

function filesToCheck(extras) {
  const files = [];
  const add = (file) => {
    if (isFile(file) && !files.some((seen) => realpathSync(seen) === realpathSync(file))) files.push(file);
  };
  factFiles('.').forEach(add);
  for (const extra of extras) {
    if (!isFile(extra)) {
      console.error(`facts-check: no such file: ${extra}`);
      process.exit(2);
    }
    add(extra);
  }
  const rules = join(root, '.claude/rules');
  if (isDir(rules)) readdirSync(rules).filter((name) => name.endsWith('.md')).sort().forEach((name) => add(join(rules, name)));
  return files;
}

function show(path) {
  if (path.startsWith(`${root}/`)) return path.slice(root.length + 1);
  return path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path;
}

const counts = { stale: 0, unchecked: 0 };
const context = {
  root,
  parent,
  home,
  isRepo,
  tracked: isRepo ? (git(root, 'ls-files') ?? '').split('\n').filter(Boolean) : [],
  commands: projectCommands(root),
  inHistory: (path) => isRepo && Boolean(git(root, 'log', '-1', '--format=%h', '--', path)?.trim()),
  problem(file, line, what) {
    console.log(`${show(file)}:${line}: ${what}`);
    counts.stale += 1;
  },
  skipped(file, line, what) {
    console.log(`${show(file)}:${line}: not checked: ${what}`);
    counts.unchecked += 1;
  },
};

const files = filesToCheck(process.argv.slice(2));
if (!files.length) {
  console.error(`facts-check: nothing to check (no AGENTS.md, CLAUDE.md, CLAUDE.local.md or .claude/rules in ${root})`);
  process.exit(2);
}
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  checkPaths(file, text, context);
  if (file.startsWith(join(root, '.claude/rules/'))) checkGlobs(file, text, context);
  if (dirname(file) !== parent) checkCommands(file, text, context);
}
const map = serviceMapPath(files, home);
if (map && isFile(map)) checkMap(map, readFileSync(map, 'utf8'), context);

console.log(`facts-check: ${counts.stale} stale, ${counts.unchecked} not checked`);
process.exit(counts.stale ? 1 : 0);
