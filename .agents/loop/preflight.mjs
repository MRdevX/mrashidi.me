#!/usr/bin/env node
// Proves that this checkout can commit and push before a run that nobody watches.
//
//   preflight [--timeout <seconds>]   -> {ok, commit, push}; each check gets the timeout (default 30)
//
// commit: an empty commit in a throwaway repo, under the identity and signing settings git resolves
// for this checkout. With commit.gpgsign on, the commit must carry a signature.
// push: `git push --dry-run` of HEAD to a branch origin does not have, so it needs write access and
// changes nothing. Hooks are off in both checks: only signing, the identity and access are tested.
//
// Exit codes: 0 both work, 1 at least one does not.

import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fail, failWith, out, parseArgs } from './lib/cli.mjs';
import { checkoutRoot } from './lib/config.mjs';

const DEFAULT_TIMEOUT_SECONDS = 30;
const COMMIT_SETTINGS = '^(user|author|committer|gpg)\\.|^commit\\.gpgsign$';
const { GIT_DIR: _dir, GIT_WORK_TREE: _tree, GIT_INDEX_FILE: _index, ...inherited } = process.env;
const env = { ...inherited, GIT_TERMINAL_PROMPT: '0' };

const withoutCredentials = (text) => text.replace(/:\/\/[^/@\s]+@/g, '://');

// Output goes to a file, not a pipe: a signer or ssh process that outlives git would hold a pipe
// open past the timeout. A process group of its own means no terminal to prompt on, and one kill.
function git(args, { cwd, scratch, seconds }) {
  const log = join(scratch, 'output');
  const fd = openSync(log, 'w');
  const result = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
    cwd,
    env,
    detached: true,
    timeout: seconds * 1000,
    stdio: ['ignore', fd, fd],
  });
  closeSync(fd);
  const output = withoutCredentials(readFileSync(log, 'utf8').trim());
  if (result.error?.code === 'ETIMEDOUT') {
    try {
      process.kill(-result.pid, 'SIGKILL');
    } catch {}
    return { ok: false, output: `no answer within ${seconds} seconds${output && `: ${output}`}` };
  }
  if (result.error) return { ok: false, output: result.error.message };
  return { ok: result.status === 0, output };
}

function setting(args) {
  const result = spawnSync('git', ['config', ...args], { cwd: checkoutRoot, env, encoding: 'utf8' });
  return result.status === 0 ? result.stdout : '';
}

function commitSettings() {
  return setting(['--null', '--get-regexp', COMMIT_SETTINGS])
    .split('\0')
    .filter(Boolean)
    .map((entry) => {
      const [key, ...value] = entry.split('\n');
      return [key, value.length > 0 ? value.join('\n') : 'true'];
    });
}

function checkCommit(scratch, seconds) {
  const signing = setting(['--type=bool', '--get', 'commit.gpgsign']).trim() === 'true';
  const format = signing ? setting(['--get', 'gpg.format']).trim() || 'openpgp' : null;
  const repo = join(scratch, 'repo');
  const run = (args, cwd = repo) => git(args, { cwd, scratch, seconds });
  const steps = [
    () => run(['init', '--quiet', repo], scratch),
    ...commitSettings().map(([key, value]) => () => run(['config', '--add', key, value])),
    () => run(['commit', '--quiet', '--allow-empty', '-m', 'preflight']),
  ];
  for (const step of steps) {
    const { ok, output } = step();
    if (!ok) return { ok, signing, format, error: output };
  }
  if (signing && !/^gpgsig/m.test(run(['cat-file', 'commit', 'HEAD']).output)) {
    return { ok: false, signing, format, error: 'commit.gpgsign is on, but the commit has no signature' };
  }
  return { ok: true, signing, format };
}

function checkPush(scratch, seconds) {
  const urls = spawnSync('git', ['remote', 'get-url', '--push', 'origin'], { cwd: checkoutRoot, env, encoding: 'utf8' });
  const remote = withoutCredentials(urls.stdout.trim()) || null;
  const target = `HEAD:refs/heads/preflight-${process.pid}-${Date.now()}`;
  const { ok, output } = git(['push', '--dry-run', 'origin', target], { cwd: checkoutRoot, scratch, seconds });
  return ok ? { ok, remote } : { ok, remote, error: output };
}

function preflight(seconds) {
  const scratch = mkdtempSync(join(tmpdir(), 'preflight-'));
  try {
    const commit = checkCommit(scratch, seconds);
    const push = checkPush(scratch, seconds);
    return { ok: commit.ok && push.ok, commit, push };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const args = parseArgs(process.argv.slice(2));
const seconds = Number(args.one('timeout') ?? DEFAULT_TIMEOUT_SECONDS);
if (args.positional.length > 0 || !(seconds > 0)) fail('Usage: preflight.mjs [--timeout <seconds>]');

try {
  const result = preflight(seconds);
  out(result, result.ok ? 0 : 1);
} catch (error) {
  failWith(error);
}
