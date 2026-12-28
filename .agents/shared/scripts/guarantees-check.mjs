#!/usr/bin/env node
// Fails when a guide's `## Guarantees` table no longer holds up (shared/references/guarantees.md).
// Usage: guarantees-check.mjs <file or folder>...
//
// Reads each file given, and every .md file under each folder given. Proof paths are resolved
// against the current working directory.
// Prints `<file>: <id>: <problem>` or `<file>: table: <problem>`, one line per problem.
// Exit 0: `guarantees: ok (<n> rows)`, or `guarantees: no tables` when no file has the heading.
// Exit 1: problems found. 2: no argument, or a path that does not exist.
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { isDir, isFile } from './lib/facts.mjs';

const HEADER = 'Id | Guarantee | Proof';
const ID = /^[A-Z]+-\d+$/;
const FENCE = /^(`{3,}(?=[^`]*$)|~{3,})/;
const DELIMITER = /^(?=.*\|)(?=.*-)[|\s:-]+$/;

function markdownFiles(paths) {
  const under = (dir) =>
    readdirSync(dir, { recursive: true })
      .filter((name) => name.endsWith('.md'))
      .sort()
      .map((name) => join(dir, name))
      .filter(isFile);
  const files = paths.flatMap((path) => (isDir(path) ? under(path) : [path]));
  return [...new Map(files.map((file) => [realpathSync(file), file])).values()];
}

function guaranteeTables(text) {
  const tables = [];
  let found = false;
  let inside = false;
  let fence = null;
  let table = null;
  const lines = text.split('\n');
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    const mark = FENCE.exec(line)?.[1];
    if (!fence && /^##? /.test(raw)) {
      inside = line === '## Guarantees';
      found ||= inside;
    }
    const opens = line.startsWith('|') || DELIMITER.test(lines[index + 1]?.trim());
    if (inside && !fence && line.includes('|') && (table || opens)) {
      if (!table) tables.push((table = []));
      table.push(line);
    } else table = null;
    if (!fence) fence = mark ?? null;
    else if (line === mark && mark.startsWith(fence)) fence = null;
  }
  return { found, tables };
}

const cells = (line) =>
  line
    .replace(/^\||(?<!\\)\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
const unticked = (cell) => cell.replace(/^`(.*)`$/, '$1');

const args = process.argv.slice(2);
const absent = args.find((path) => !existsSync(path));
if (!args.length || absent !== undefined) {
  if (absent !== undefined) console.error(`guarantees: no such path: ${absent}`);
  console.error('usage: guarantees-check.mjs <file or folder>...');
  process.exit(2);
}

const seen = new Map();
let found = false;
let rows = 0;
let problems = 0;

function problem(file, subject, what) {
  console.log(`${file}: ${subject}: ${what}`);
  problems += 1;
}

function checkRow(file, row) {
  const [id = '', , proof = ''] = cells(row).map(unticked);
  rows += 1;
  if (!ID.test(id)) problem(file, id, 'id is not capitals, a hyphen and a number');
  if (seen.has(id)) problem(file, id, `id already used in ${seen.get(id)}`);
  else seen.set(id, file);
  if (!proof) problem(file, id, 'no proof path');
  else if (!isFile(proof)) problem(file, id, `proof \`${proof}\` does not exist`);
}

for (const file of markdownFiles(args)) {
  const guide = guaranteeTables(readFileSync(file, 'utf8'));
  found ||= guide.found;
  for (const [header, ...body] of guide.tables) {
    const names = cells(header).join(' | ');
    if (names !== HEADER) {
      problem(file, 'table', `header is \`${names}\`, not \`${HEADER}\``);
      continue;
    }
    if (DELIMITER.test(body[0])) body.shift();
    body.forEach((row) => checkRow(file, row));
  }
}

if (problems) process.exitCode = 1;
else console.log(found ? `guarantees: ok (${rows} rows)` : 'guarantees: no tables');
