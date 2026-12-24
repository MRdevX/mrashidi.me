import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { inlineTokens, isDir } from '../lib/facts.mjs';

const NOT_A_PATH = /\s|:\/\/|^-|^\/\/|[=$()"'@,;|\\&:!+%]/;
const WILDCARD = /[*?[{<]/;

export function pathOf(token) {
  let path = token.split('#')[0];
  path = /^(.*[^:]):\d+(-\d+)?$/.exec(path)?.[1] ?? path;
  path = path.replace(/[.,]$/, '');
  if (!path.includes('/') || NOT_A_PATH.test(path)) return '';
  const wild = path.search(WILDCARD);
  if (wild < 0) return path;
  const fixed = path.slice(0, wild);
  return fixed.includes('/') ? `${fixed.slice(0, fixed.lastIndexOf('/'))}/` : '';
}

function inTree(tracked, path) {
  const want = path.replace(/\/$/, '');
  return tracked.some((file) => file === want || file.endsWith(`/${want}`) || file.startsWith(`${want}/`) || file.includes(`/${want}/`));
}

function inSibling(parent, path) {
  return readdirSync(parent)
    .filter((name) => !name.startsWith('.') && isDir(join(parent, name)))
    .some((name) => existsSync(join(parent, name, path)));
}

export function checkPaths(file, text, { root, parent, home, tracked, inHistory, problem }) {
  const dir = dirname(file);
  for (const { line, token } of inlineTokens(text)) {
    const path = pathOf(token);
    if (!path) continue;
    const missing = () => problem(file, line, `path \`${token}\` does not exist`);
    if (path.startsWith('~/')) {
      if (!existsSync(join(home, path.slice(2)))) missing();
      continue;
    }
    if (path.startsWith(`${home}/`) || path.startsWith(`${parent}/`)) {
      if (!existsSync(path)) missing();
      continue;
    }
    if (path.startsWith('/')) continue;
    if (existsSync(join(root, path)) || existsSync(join(dir, path))) continue;
    if (dir === parent && inSibling(parent, path)) continue;
    if (inTree(tracked, path)) continue;
    const first = path.split('/')[0];
    const pathLike = /^\.\.?\//.test(path) || path.endsWith('/') || /\.[A-Za-z][A-Za-z0-9]*$/.test(basename(path));
    if (pathLike || existsSync(join(root, first)) || existsSync(join(dir, first)) || inHistory(first)) missing();
  }
}
