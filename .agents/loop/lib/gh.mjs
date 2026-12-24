import { spawnSync } from 'node:child_process';
import { fail, MAX_BUFFER } from './cli.mjs';
import { checkoutRoot } from './config.mjs';

export const CURRENT_REPO = 'repos/{owner}/{repo}';

export function gh(args, { input } = {}) {
  const result = spawnSync('gh', args, { cwd: checkoutRoot, encoding: 'utf8', input, maxBuffer: MAX_BUFFER });
  if (result.error) {
    const stderr = result.error.code === 'ENOENT' ? 'the gh CLI is not installed (https://cli.github.com)' : result.error.message;
    return { status: 127, stdout: '', stderr };
  }
  return { status: result.status ?? 1, stdout: result.stdout, stderr: result.stderr };
}

// REST only: cloud sessions block GraphQL, which `gh pr` and `gh issue` use.
export function ghApi(path, { method = 'GET', body, paginate = false, allowFail = false } = {}) {
  const args = ['api', '-X', method, path, '-H', 'Accept: application/vnd.github+json'];
  if (paginate) args.push('--paginate', '--slurp');
  if (body !== undefined) args.push('--input', '-');
  const result = gh(args, { input: body === undefined ? undefined : JSON.stringify(body) });
  if (result.status !== 0) {
    if (allowFail) return null;
    fail(`gh api ${method} ${path}: ${(result.stderr || result.stdout).trim()}`);
  }
  if (!result.stdout.trim()) return null;
  try {
    const data = JSON.parse(result.stdout);
    return paginate ? data.flat() : data;
  } catch {
    return fail(`gh api ${method} ${path} returned unparseable JSON`);
  }
}
