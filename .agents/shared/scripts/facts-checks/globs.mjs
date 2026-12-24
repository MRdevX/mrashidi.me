import { git } from '../lib/facts.mjs';

export function expandBraces(glob) {
  const match = /^([^{]*)\{([^{}]*)\}(.*)$/.exec(glob);
  if (!match) return [glob];
  const [, before, body, after] = match;
  return body ? body.split(',').flatMap((choice) => expandBraces(`${before}${choice}${after}`)) : [];
}

function splitTopLevel(list) {
  const items = [];
  let depth = 0;
  let item = '';
  for (const char of list) {
    if (char === '{') depth += 1;
    if (char === '}') depth -= 1;
    if (char === ',' && depth === 0) {
      items.push(item);
      item = '';
    } else item += char;
  }
  return [...items, item];
}

export function ruleGlobs(text) {
  const lines = text.split('\n');
  if (lines[0] !== '---') return [];
  const globs = [];
  const add = (line, item) => {
    const glob = item.replace(/^[ \t"']+|[ \t"']+$/g, '');
    if (glob) globs.push({ line, glob });
  };
  let listing = false;
  for (let index = 1; index < lines.length && lines[index] !== '---'; index += 1) {
    const text = lines[index];
    if (text.startsWith('paths:')) {
      const rest = text.replace(/^paths:[ \t]*/, '').replace(/^\[|\][ \t]*$/g, '');
      listing = rest === '';
      for (const item of splitTopLevel(rest)) add(index + 1, item);
    } else if (listing && /^[ \t]*-[ \t]/.test(text)) add(index + 1, text.replace(/^[ \t]*-[ \t]*/, ''));
    else if (listing && /^[^ \t#]/.test(text)) listing = false;
  }
  return globs;
}

export function checkGlobs(file, text, { root, isRepo, problem, skipped }) {
  for (const { line, glob } of ruleGlobs(text)) {
    if (!isRepo) {
      skipped(file, line, `glob \`${glob}\`: ${root} is not a git repository`);
      continue;
    }
    const matches = (pattern) => Boolean(git(root, 'ls-files', `:(glob)${pattern.replace(/^\.\//, '').replace(/^\//, '')}`)?.trim());
    if (!expandBraces(glob).some(matches)) problem(file, line, `paths glob \`${glob}\` matches no tracked file`);
  }
}
