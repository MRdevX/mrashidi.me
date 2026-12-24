import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isDir, ticks } from '../lib/facts.mjs';

const cellsOf = (line) => line.split('|').slice(1, -1).map((cell) => cell.trim());

export function mapEntries(text) {
  const keys = new Set();
  const sources = [];
  const refs = [];
  let table = null;
  text.split('\n').forEach((raw, index) => {
    const line = index + 1;
    if (!raw.startsWith('|')) {
      table = null;
      return;
    }
    const cells = raw.split('|').slice(1, -1);
    if (!table) {
      const names = cellsOf(raw).map((cell) => cell.toLowerCase());
      table = { kind: names[0], source: names.findLastIndex((name, column) => column > 0 && name.startsWith('source')), header: true };
      return;
    }
    if (table.header) {
      table.header = false;
      return;
    }
    if (table.kind === 'key') {
      const key = cells[0].trim().replaceAll('`', '');
      if (key) keys.add(key);
    }
    if (table.kind !== 'service') return;
    cells.slice(1).forEach((cell, offset) => {
      const column = offset + 1;
      if (column === table.source) {
        for (const { token, before } of sourceTokens(cell)) sources.push({ line, value: token, repo: before || '-' });
      } else {
        for (const key of ticks(cell.replace(/\([^)]*\)/g, ''))) refs.push({ line, column, key });
      }
    });
  });
  const known = (want) => keys.has(want) || (want.endsWith('*') && [...keys].some((key) => key.startsWith(want.slice(0, -1))));
  const columnHits = (column) => refs.filter((ref) => ref.column === column);
  const unknownKeys = refs.filter((ref) => {
    const inColumn = columnHits(ref.column);
    const hits = inColumn.filter((other) => known(other.key)).length;
    return hits > 0 && hits * 2 >= inColumn.length && !known(ref.key);
  });
  return { sources, unknownKeys };
}

function sourceTokens(cell) {
  const found = [];
  let rest = cell;
  for (let at = rest.indexOf('`'); at >= 0; at = rest.indexOf('`')) {
    const before = rest.slice(0, at).trim().replace(/^.*[ \t,;]/, '');
    rest = rest.slice(at + 1);
    const stop = rest.indexOf('`');
    if (stop < 0) break;
    found.push({ token: rest.slice(0, stop), before });
    rest = rest.slice(stop + 1);
  }
  return found;
}

export function checkMap(map, text, { root, parent, inHistory, problem, skipped }) {
  const { sources, unknownKeys } = mapEntries(text);
  for (const { line, value, repo } of sources) {
    const path = value.split('<')[0].split(/[*?]/)[0];
    if (!path) continue;
    if (repo !== '-' && join(parent, repo) !== root) {
      if (isDir(join(parent, repo))) {
        if (!existsSync(join(parent, repo, path))) problem(map, line, `source \`${value}\` does not exist in sibling repo ${repo}`);
      } else if (!existsSync(join(root, path))) skipped(map, line, `source ${repo} \`${value}\`: no folder ${repo} beside this repo`);
      continue;
    }
    if (existsSync(join(root, path))) continue;
    const first = path.split('/')[0];
    if (first !== path && isDir(join(parent, first)) && join(parent, first) !== root) {
      if (!existsSync(join(parent, path))) problem(map, line, `source \`${value}\` does not exist in sibling repo ${first}`);
    } else if (existsSync(join(root, first)) || inHistory(first)) problem(map, line, `source \`${value}\` does not exist`);
    else skipped(map, line, `source \`${value}\`: no folder ${first} here or beside this repo`);
  }
  for (const { line, key } of unknownKeys) problem(map, line, `key \`${key}\` has no row in a Key table`);
}
