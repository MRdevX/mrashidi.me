import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail } from './cli.mjs';

const loopDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const checkoutRoot = dirname(dirname(loopDir));
export const CONFIG_FILE = 'docs/agent/ticket-loop.json';

const STATE_DEFAULTS = {
  backlog: 'Backlog',
  todo: 'Todo',
  inProgress: 'In Progress',
  inReview: 'In Review',
  blocked: 'Blocked',
  shipped: ['Done'],
  dropped: ['Canceled', 'Duplicate'],
};

const ID_SHAPES = {
  linear: { source: '[A-Z][A-Z0-9]+-\\d+', example: 'ABC-12' },
  github: { source: '#\\d+', example: '#12' },
};

export function mainRoot() {
  try {
    const commonDir = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: checkoutRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return dirname(commonDir);
  } catch {
    return checkoutRoot;
  }
}

export function loadRootEnv() {
  for (const root of new Set([checkoutRoot, mainRoot()])) {
    for (const name of ['.env', '.env.local']) {
      const path = join(root, name);
      if (!existsSync(path)) continue;
      for (const line of readFileSync(path, 'utf8').split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).replace(/^export\s+/, '').trim();
        if (!key || process.env[key] !== undefined) continue;
        let value = trimmed.slice(eq + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        process.env[key] = value;
      }
    }
  }
}

function trackersOf(raw) {
  if (raw.trackers) return raw.trackers;
  if (!raw.tracker) return {};
  return { [raw.tracker]: raw.tracker === 'linear' ? { team: raw.team } : {} };
}

function idShapes(names) {
  const shapes = names.map((name) => ID_SHAPES[name]);
  const source = shapes.length === 1 ? shapes[0].source : `(?:${shapes.map((s) => s.source).join('|')})`;
  const dirSource = source.replace('#', 'gh-');
  return {
    source,
    exact: new RegExp(`^${source}$`),
    number: (id) => Number(/(\d+)$/.exec(id)[1]),
    dirName: (id) => id.replace(/^#/, 'gh-'),
    fromDirName: (name) => name.replace(/^gh-/, '#'),
    isDirName: (name) => new RegExp(`^${dirSource}$`).test(name),
    trackerOf: (id) => names.find((name) => new RegExp(`^${ID_SHAPES[name].source}$`).test(id ?? '')) ?? null,
  };
}

export function parseLoopConfig(raw) {
  const trackers = trackersOf(raw);
  const names = Object.keys(trackers);
  if (names.length === 0 || names.some((name) => !ID_SHAPES[name])) {
    throw new Error(`${CONFIG_FILE}: tracker (or each key of trackers) must be linear or github`);
  }
  const team = trackers.linear?.team;
  if (names.includes('linear') && !team) throw new Error(`${CONFIG_FILE}: linear needs a team key`);
  const defaultTracker = raw.default ?? names[0];
  if (!names.includes(defaultTracker)) throw new Error(`${CONFIG_FILE}: default must be one of ${names.join(', ')}`);
  const required = raw.requiredChecks;
  if (required !== undefined && !(Array.isArray(required) && required.every((name) => typeof name === 'string' && name))) {
    throw new Error(`${CONFIG_FILE}: requiredChecks must be a list of check names`);
  }
  const shapes = idShapes(names);
  const examples = names.map((name) => (name === 'linear' ? `${team}-12` : ID_SHAPES[name].example));
  const { tracker: _single, trackers: _all, ...rest } = raw;
  return {
    readyLabel: 'agent-ready',
    ...rest,
    trackers: names,
    default: defaultTracker,
    team,
    states: { ...STATE_DEFAULTS, ...raw.states },
    id: { ...shapes, example: examples.join(' or ') },
  };
}

export function loopConfig(root = checkoutRoot) {
  const path = join(root, CONFIG_FILE);
  if (!existsSync(path)) {
    throw new Error(`No ${CONFIG_FILE} in ${root}; see the autopilot skill for its shape.`);
  }
  let raw;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`${CONFIG_FILE} is not valid JSON: ${error.message}`);
  }
  return parseLoopConfig(raw);
}

export function loopConfigOrFail(root = checkoutRoot) {
  try {
    return loopConfig(root);
  } catch (error) {
    return fail(error.message);
  }
}
