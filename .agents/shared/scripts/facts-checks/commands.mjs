import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inlineTokens } from '../lib/facts.mjs';

const BUILTINS = new Set(
  'add bin cache config constraints create dedupe dlx exec explain global info init install link node npm pack patch patch-commit plugin rebuild remove run search set stage store unlink unplug up update upgrade upgrade-interactive version why workspace workspaces'.split(' '),
);
const COMMAND = /^\s*(yarn|pnpm|npm|make)(\s+run)?\s+([A-Za-z0-9:_./-]+)(.*)$/;

export function projectCommands(root) {
  const manifest = join(root, 'package.json');
  const makefile = join(root, 'Makefile');
  let pkg = {};
  try {
    pkg = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {};
  } catch {}
  const targets = existsSync(makefile)
    ? readFileSync(makefile, 'utf8')
        .split('\n')
        .map((line) => /^([A-Za-z0-9_.-]+)\s*:([^=].*)?$/.exec(line)?.[1])
        .filter(Boolean)
    : [];
  return {
    hasPackage: existsSync(manifest),
    hasMakefile: existsSync(makefile),
    scripts: Object.keys(pkg.scripts ?? {}),
    deps: [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})],
    targets,
  };
}

function checkPart(part, { root, commands, report }) {
  const match = COMMAND.exec(part);
  if (!match) return;
  const [, tool, run = '', name, rest] = match;
  if (name.startsWith('-')) return;
  if (tool === 'make') {
    if (!commands.hasMakefile || /^[=<*]/.test(rest)) return;
    if (!commands.targets.includes(name)) report.problem(`\`make ${name}\`: no such target in Makefile`);
    return;
  }
  if (!commands.hasPackage || (tool === 'npm' && !run) || (!run && BUILTINS.has(name))) return;
  if (/^[<*]/.test(rest)) {
    if (!commands.scripts.some((script) => script.startsWith(name))) {
      report.problem(`\`${tool} ${name}<...>\`: no package.json script starts with \`${name}\``);
    }
    return;
  }
  if (commands.scripts.includes(name)) return;
  if (run || name.includes(':')) report.problem(`\`${tool}${run ? ' run' : ''} ${name}\`: no such script in package.json`);
  else if (!commands.deps.includes(name) && !existsSync(join(root, 'node_modules/.bin', name))) {
    report.skipped(`\`${tool} ${name}\`: not a script, may be a binary`);
  }
}

export function checkCommands(file, text, { root, commands, problem, skipped }) {
  for (const { line, token } of inlineTokens(text)) {
    const report = { problem: (what) => problem(file, line, what), skipped: (what) => skipped(file, line, what) };
    for (const part of token.split(/&&|\|\||;|\|/).filter(Boolean)) checkPart(part, { root, commands, report });
  }
}
