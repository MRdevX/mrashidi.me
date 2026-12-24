#!/usr/bin/env node
// The deterministic half of the ticket loop: what must be an exit code, not a model's call.
// The tracker is read and written by the orchestrator (linear.mjs, github.mjs or an MCP), never
// here. Ids are `<TEAM>-nn` for Linear and `#nn` for GitHub, per docs/agent/ticket-loop.json.
//
//   rank                                 <- graph JSON on stdin -> claimable, waiting, stale, merged
//   epic open|status <branch>            -> the run's epic branch and worktree, merged ids, unpushed merges
//   epic merge <id> <subject> --into <branch>
//                                        -> land the ticket branch in the epic branch, drop its worktree
//   epic push <branch>                   -> take in what others pushed to the branch, then push it (never forced)
//   epic close <branch>                  -> drop the pushed epic's worktree and local branch
//   worktree add <id> <branch> [--base <ref>]
//   worktree remove <id> | worktree sweep   (sweep also closes clean, pushed epics)
//
// A ticket's code is found by the merge subject `<subject> (<id>)` the loop writes, in the
// epic branch or, once the epic PR lands, on origin/main. A squash-merged PR keeps only
// `Fixes <id>` in its body, so `gh` is the last resort, and a missing `gh` means "not on main"
// rather than an error.
//
// Exit codes: 0 ok, 1 error, 2 nothing claimable, 3 epic moved under the ticket.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fail, failWith, MAX_BUFFER, out, parseArgs } from './lib/cli.mjs';
import { checkoutRoot, loopConfigOrFail, mainRoot } from './lib/config.mjs';
import { CURRENT_REPO, ghApi } from './lib/gh.mjs';
import { closingKeysIn, mergedKeysIn } from './lib/issue-refs.mjs';
import { rankGraph } from './lib/rank.mjs';

const EXIT = { ok: 0, error: 1, no: 2, moved: 3 };
const config = loopConfigOrFail();
const { states, id: ids, readyLabel } = config;

const main = mainRoot();
// Nested in the checkout that runs the loop, not in main: the Claude desktop app lets a
// session and its subagents write only inside that session's own worktree.
const worktrees = join(checkoutRoot, '.claude', 'worktrees');

function git(args, cwd = main) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: MAX_BUFFER,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function gitOk(args, cwd = main) {
  return spawnSync('git', args, { cwd, stdio: 'ignore' }).status === 0;
}

function hasRef(ref) {
  return gitOk(['rev-parse', '--verify', '--quiet', ref]);
}

function issueNumber(id) {
  if (!ids.exact.test(id)) fail(`Not an issue id for this project: ${id} (expected like ${ids.example})`);
  return ids.number(id);
}

function mergedKeysInLog(range) {
  return new Set(mergedKeysIn(git(['log', '--format=%B', range]), ids.source));
}

function mergedOnMain() {
  return hasRef('origin/main') ? mergedKeysInLog('origin/main') : new Set();
}

function mergedOnBranch(ref) {
  return hasRef(ref) ? mergedKeysInLog(`origin/main..${ref}`) : new Set();
}

// REST search, not `gh pr list`: cloud sessions block `gh pr` (GraphQL).
function mergedPrOnMain(id) {
  const query = `repo:{owner}/{repo}+is:pr+is:merged+in:body+${encodeURIComponent(`"${id}"`)}`;
  const pr = ghApi(`search/issues?q=${query}&per_page=20`, { allowFail: true })?.items.find((p) =>
    closingKeysIn(p.body ?? '', ids.source).includes(id),
  );
  const sha = pr && ghApi(`${CURRENT_REPO}/pulls/${pr.number}`, { allowFail: true })?.merge_commit_sha;
  return sha && gitOk(['merge-base', '--is-ancestor', sha, 'origin/main']) ? pr.html_url : null;
}

function onMainCheck(onMain) {
  return (id) => {
    if (onMain.has(id)) return { id, onMain: true, via: 'origin/main' };
    const pr = mergedPrOnMain(id);
    return pr ? { id, onMain: true, via: pr } : { id, onMain: false, via: null };
  };
}

function worktreePath(id) {
  return join(worktrees, ids.dirName(id));
}

function epicPath(branch) {
  return join(worktrees, `epic-${branch.replaceAll('/', '-')}`);
}

function readGraph() {
  let raw = '';
  try {
    raw = readFileSync(0, 'utf8');
  } catch {
    fail('rank reads the graph as JSON on stdin.');
  }
  try {
    return JSON.parse(raw);
  } catch {
    fail('rank could not parse the JSON on stdin.');
  }
}

function rank() {
  const graph = readGraph();
  const result = rankGraph(graph, {
    states,
    readyLabel,
    inEpic: graph.epicBranch ? mergedOnBranch(graph.epicBranch) : new Set(),
    checkMain: onMainCheck(mergedOnMain()),
    hasTraces: (issue) =>
      existsSync(worktreePath(issue.id)) ||
      Boolean(issue.branch && (hasRef(`refs/heads/${issue.branch}`) || hasRef(`origin/${issue.branch}`))),
    issueNumber,
  });
  out({ ok: true, ...result }, result.claimable.length > 0 ? EXIT.ok : EXIT.no);
}

function gitFetch(...refs) {
  for (const ref of refs) {
    const result = spawnSync('git', ['fetch', '--quiet', 'origin', ref], { cwd: main, encoding: 'utf8' });
    if (result.status !== 0 && ref === 'main') {
      console.error(`agent-loop: could not fetch origin main, working from the last fetch: ${result.stderr.trim()}`);
    }
  }
}

function bootstrap(path) {
  if (!config.bootstrap) return { ready: true, output: '' };
  const result = spawnSync(config.bootstrap, { cwd: path, encoding: 'utf8', shell: true });
  return { ready: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim() };
}

function epicState(branch) {
  const path = epicPath(branch);
  const remote = hasRef(`origin/${branch}`);
  const local = hasRef(`refs/heads/${branch}`);
  const pushedBase = remote ? `origin/${branch}` : 'origin/main';
  const onMain = mergedOnMain();
  return {
    path,
    branch,
    worktree: existsSync(path),
    local,
    remote,
    merged: local ? [...mergedOnBranch(branch)].filter((id) => !onMain.has(id)) : [],
    unpushed: local ? Number(git(['rev-list', '--count', `${pushedBase}..${branch}`])) : 0,
    behindMain: local ? Number(git(['rev-list', '--count', `${branch}..origin/main`])) : 0,
  };
}

function epicOpen(branch) {
  gitFetch('main', branch);
  const path = epicPath(branch);
  const remote = hasRef(`origin/${branch}`);
  let created = false;

  if (!hasRef(`refs/heads/${branch}`)) {
    git(['branch', '--no-track', branch, remote ? `origin/${branch}` : 'origin/main']);
    created = true;
  } else if (remote && !gitOk(['merge-base', '--is-ancestor', `origin/${branch}`, branch])) {
    if (!gitOk(['merge-base', '--is-ancestor', branch, `origin/${branch}`]))
      fail(`${branch} and origin/${branch} have diverged; reconcile them by hand.`);
    if (existsSync(path)) git(['merge', '--ff-only', `origin/${branch}`], path);
    else git(['branch', '-f', branch, `origin/${branch}`]);
  }

  let boot = { ready: true, output: '' };
  if (!existsSync(path)) {
    git(['worktree', 'add', path, branch]);
    boot = bootstrap(path);
  } else if (git(['rev-parse', '--abbrev-ref', 'HEAD'], path) !== branch) {
    fail(`${path} is not on ${branch}; remove it first.`);
  }

  out({ ok: boot.ready, created, ...epicState(branch), bootstrap: boot.output }, boot.ready ? EXIT.ok : EXIT.error);
}

function epicMerge(id, subject, branch) {
  if (!subject || !branch) fail(`epic merge needs: epic merge ${ids.example} "<subject>" --into <branch>`);
  const epic = epicPath(branch);
  const ticket = worktreePath(id);
  if (!existsSync(epic)) fail(`No epic worktree at ${epic}; run epic open ${branch} first.`);
  if (!existsSync(ticket)) fail(`No ticket worktree at ${ticket}.`);
  if (git(['status', '--porcelain'], ticket)) fail(`${ticket} has uncommitted changes.`);

  const ticketBranch = git(['rev-parse', '--abbrev-ref', 'HEAD'], ticket);
  const tip = git(['rev-parse', 'HEAD'], epic);
  if (git(['merge-base', tip, ticketBranch]) !== tip)
    fail(
      `${ticketBranch} is not based on the tip of ${branch}; rebase it onto ${branch}.`,
      EXIT.moved,
    );
  if (git(['rev-list', '--count', `${tip}..${ticketBranch}`]) === '0')
    fail(`${ticketBranch} has no commits beyond ${branch}.`);

  const merge = spawnSync('git', ['merge', '--no-ff', ticketBranch, '-m', `${subject} (${id})`], { cwd: epic, encoding: 'utf8' });
  if (merge.status !== 0) {
    spawnSync('git', ['merge', '--abort'], { cwd: epic });
    fail(`Merging ${ticketBranch} into ${branch} failed and was aborted: ${(merge.stdout + merge.stderr).trim()}`);
  }
  git(['worktree', 'remove', '--force', ticket]);
  git(['branch', '-D', ticketBranch]);
  out({ ok: true, id, branch, sha: git(['rev-parse', '--short', 'HEAD'], epic), ticketBranch });
}

// `ls-remote`, not the last fetch: it tells a branch that is not there yet from a remote that did not answer.
function onRemote(branch) {
  const listed = spawnSync('git', ['ls-remote', '--exit-code', 'origin', `refs/heads/${branch}`], { cwd: main, encoding: 'utf8' });
  if (listed.status === 0) return true;
  if (listed.status === 2) return false;
  return fail(`Could not reach origin: ${listed.stderr.trim()}`);
}

function epicPush(branch) {
  const path = epicPath(branch);
  if (!existsSync(path)) fail(`No epic worktree at ${path}; run epic open ${branch} first.`);
  if (!isClean(path)) fail(`${path} has uncommitted changes.`);

  const remote = onRemote(branch);
  let pulled = 0;
  if (remote) {
    git(['fetch', '--quiet', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`]);
    pulled = Number(git(['rev-list', '--count', `${branch}..origin/${branch}`]));
  }
  if (pulled > 0) {
    const merge = spawnSync('git', ['merge', '--ff', '--no-edit', `origin/${branch}`], { cwd: path, encoding: 'utf8' });
    if (merge.status !== 0) {
      spawnSync('git', ['merge', '--abort'], { cwd: path });
      fail(`Merging origin/${branch} into ${branch} failed and was aborted: ${(merge.stdout + merge.stderr).trim()}`);
    }
  }

  const pushed = Number(git(['rev-list', '--count', `${remote ? `origin/${branch}` : 'origin/main'}..${branch}`]));
  if (pushed > 0) git(['push', '--quiet', '-u', 'origin', `refs/heads/${branch}:refs/heads/${branch}`], path);
  return { branch, pulled, pushed, head: git(['rev-parse', 'HEAD'], path) };
}

function worktreeAdd(id, branch, base = 'origin/main') {
  if (!branch) fail(`worktree add needs the issue's branch name: worktree add ${ids.example} <branch>`);
  const path = worktreePath(id);
  if (existsSync(path)) fail(`${path} already exists; remove it first (worktree remove ${id}).`);
  gitFetch('main');
  const reused = hasRef(`refs/heads/${branch}`);
  git(reused ? ['worktree', 'add', path, branch] : ['worktree', 'add', path, '-b', branch, base]);
  const boot = bootstrap(path);
  out({ ok: boot.ready, path, branch, base, reused, bootstrap: boot.output }, boot.ready ? EXIT.ok : EXIT.error);
}

function branchAt(path) {
  return git(['rev-parse', '--abbrev-ref', 'HEAD'], path);
}

function isPushed(path, branch) {
  return (
    hasRef(`origin/${branch}`) &&
    git(['rev-list', '--count', `origin/${branch}..HEAD`], path) === '0'
  );
}

function isClean(path) {
  return git(['status', '--porcelain'], path) === '';
}

function removeWorktree(path) {
  const branch = branchAt(path);
  const unpushed = !isPushed(path, branch);
  git(['worktree', 'remove', '--force', path]);
  const branchDeleted = !unpushed && branch !== 'main';
  if (branchDeleted) git(['branch', '-D', branch]);
  return { removed: true, branch, branchDeleted, unpushed };
}

function worktreeRemove(id) {
  const path = worktreePath(id);
  return existsSync(path) ? { id, ...removeWorktree(path) } : { id, removed: false };
}

function epicClose(branch) {
  gitFetch(branch);
  const path = epicPath(branch);
  if (!existsSync(path)) return { branch, removed: false };
  if (!isClean(path)) fail(`${path} has uncommitted changes.`);
  if (!isPushed(path, branch)) fail(`${branch} has commits not on origin/${branch}; push first.`);
  return removeWorktree(path);
}

function worktreeSweep() {
  const names = existsSync(worktrees) ? readdirSync(worktrees) : [];
  const tickets = names.filter(ids.isDirName).map(ids.fromDirName);
  const kept = tickets.filter((id) => !isClean(worktreePath(id)));
  const removed = tickets.filter((id) => !kept.includes(id)).map(worktreeRemove);
  const closedEpics = names
    .filter((name) => name.startsWith('epic-'))
    .map((name) => join(worktrees, name))
    .filter((path) => isClean(path) && isPushed(path, branchAt(path)))
    .map(removeWorktree);
  out({ ok: true, removed, kept, closedEpics });
}

const args = parseArgs(process.argv.slice(2));
const [command, action, first, second] = args.positional;

function dispatch() {
  switch (command) {
    case 'rank':
      rank();
      break;
    case 'epic': {
      if (action === 'open' && first) epicOpen(first);
      else if (action === 'status' && first) {
        gitFetch('main', first);
        out({ ok: true, ...epicState(first) });
      } else if (action === 'merge' && first) {
        issueNumber(first);
        epicMerge(first, second, args.one('into'));
      } else if (action === 'push' && first) out({ ok: true, ...epicPush(first) });
      else if (action === 'close' && first) out({ ok: true, ...epicClose(first) });
      else
        fail(
          'Usage: epic open|status|push|close <branch> | epic merge <id> "<subject>" --into <branch>',
        );
      break;
    }
    case 'worktree': {
      if (action === 'sweep') worktreeSweep();
      else if (action === 'add' && first) {
        issueNumber(first);
        worktreeAdd(first, second, args.one('base'));
      } else if (action === 'remove' && first) {
        issueNumber(first);
        out({ ok: true, ...worktreeRemove(first) });
      } else
        fail(
          'Usage: worktree add <id> <branch> [--base <ref>] | worktree remove <id> | worktree sweep',
        );
      break;
    }
    default:
      fail(
        'Usage: agent-loop.mjs rank | epic open|status|merge|push|close … | worktree add|remove|sweep …',
      );
  }
}

try {
  dispatch();
} catch (error) {
  failWith(error);
}
