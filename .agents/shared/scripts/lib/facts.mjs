import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const FACT_FILES = ['AGENTS.md', 'CLAUDE.md', 'CLAUDE.local.md'];

export function git(root, ...args) {
  try {
    return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

export function mainRoot(dir = '.') {
  const common = git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir')?.trim();
  return common ? common.replace(/\/\.git$/, '') : process.cwd();
}

export const isFile = (path) => existsSync(path) && statSync(path).isFile();
export const isDir = (path) => existsSync(path) && statSync(path).isDirectory();

export function factFiles(dir = '.') {
  const root = mainRoot(dir);
  return [root, dirname(root)].flatMap((folder) => FACT_FILES.map((name) => join(folder, name)).filter(isFile));
}

export function factRows(name, text) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.split('\n').filter((line) => new RegExp(`^\\|\\s*(\\*\\*)?${escaped}(\\*\\*)?\\s*\\|`).test(line));
}

export function ticks(text) {
  const found = [];
  let rest = text;
  for (let start = rest.indexOf('`'); start >= 0; start = rest.indexOf('`')) {
    rest = rest.slice(start + 1);
    const stop = rest.indexOf('`');
    if (stop < 0) break;
    found.push(rest.slice(0, stop));
    rest = rest.slice(stop + 1);
  }
  return found;
}

export function inlineTokens(text) {
  let fence = false;
  return text.split('\n').flatMap((line, index) => {
    if (/^[ \t]*(```|~~~)/.test(line)) {
      fence = !fence;
      return [];
    }
    return fence ? [] : ticks(line).map((token) => ({ line: index + 1, token }));
  });
}

export function serviceMapPath(files, home) {
  for (const file of files) {
    const [row] = factRows('Service map', readFileSync(file, 'utf8'));
    const value = row && ticks(row).find((token) => token.endsWith('.md'));
    if (!value) continue;
    if (value.startsWith('~/')) return join(home, value.slice(2));
    return value.startsWith('/') ? value : join(dirname(file), value);
  }
  return null;
}
