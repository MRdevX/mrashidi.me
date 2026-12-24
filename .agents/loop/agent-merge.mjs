#!/usr/bin/env node
// The merge half of the agent ticket loop. The orchestrator in the autopilot skill
// decides which ticket is worked on (ranked by agent-loop.mjs); this decides whether the PR
// that came out of it may land without a human.
//
//   merge  <pr>  -> poll until the checks settle, then merge with the repository's allowed method
//                   (squash, else a merge commit, else rebase), or exit non-zero
//   main-health  -> was the last run of `mainWorkflow` (docs/agent/ticket-loop.json, else any
//                   workflow) on main green (the next pass's precondition)
//
// Why the checks are polled here instead of `gh pr merge --auto`: GitHub auto-merge needs
// `allow_auto_merge` plus at least one required status check, and branch protection is not
// available on every plan. With nothing required, GitHub reports a PR whose
// Verify run failed as perfectly mergeable, so the green/red call cannot be delegated to it
// and has to be made from the check runs themselves.
//
// Some projects run no workflow on a PR at all (some dispatch them on demand), so a PR
// with no Actions check is green rather than pending -- but only once the grace window
// has passed, because an empty check list is also what GitHub returns in the seconds between
// the push and a dispatched run being queued. Merging inside that window merges before it starts.
// A project whose PR gate must have passed lists it in `requiredChecks`
// (docs/agent/ticket-loop.json): until each named check has passed, the PR is pending, however
// long the runner takes to pick it up, so a gate that never ran never reads as green.
//
// Pull requests go through REST `gh api`: cloud sessions block `gh pr` (GraphQL).
//
// Exit codes: 0 done, 1 error, 4 checks red, 5 timed out, 6 blocked, 7 main is red.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fail, failWith, out, parseArgs } from './lib/cli.mjs';
import { CONFIG_FILE, checkoutRoot, loopConfig } from './lib/config.mjs';
import { CURRENT_REPO, gh, ghApi } from './lib/gh.mjs';
import { readChecks, readPr, settle } from './lib/merge-gate.mjs';
import { mergeMethod } from './lib/merge-method.mjs';
import { prRef } from './lib/pull-request.mjs';

const EXIT = { ok: 0, error: 1, red: 4, timeout: 5, blocked: 6, mainRed: 7 };

const TIMEOUT_MINS = 25;
const POLL_SECS = 20;
const GRACE_SECS = 120;

const [command, target] = parseArgs(process.argv.slice(2)).positional;
const REPO = prRef(target)?.repo ? `repos/${prRef(target).repo}` : CURRENT_REPO;

const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

function pullPath(pr) {
  const ref = prRef(pr);
  if (!ref) fail(`Not a pull request number or URL: ${pr}`);
  return `${REPO}/pulls/${ref.number}`;
}

function requiredChecks() {
  if (!existsSync(join(checkoutRoot, CONFIG_FILE))) return [];
  return loopConfig().requiredChecks ?? [];
}

function checkSummaries(checks) {
  return checks.map((check) => ({
    name: check.name,
    workflow: check.workflow ?? null,
    bucket: check.bucket,
    link: check.link ?? null,
  }));
}

function settlePr(pr, deadline, onTick) {
  return settle({
    read: () => readPr(pullPath(pr)),
    checksOf: (detail) => readChecks(REPO, detail),
    required: requiredChecks(),
    deadline,
    pollSecs: POLL_SECS,
    graceSecs: GRACE_SECS,
    onTick,
  });
}

async function cmdMerge(pr) {
  if (!pr) fail('merge needs a PR number or URL.');

  const onTick = ({ state, pending, waitingFor }) => {
    const names = [...new Set([...pending.map((check) => check.name), ...waitingFor])].join(', ');
    console.error(`waiting: ${state}${names ? ` (${names})` : ' (no workflow run yet)'}`);
  };

  const deadline = Date.now() + TIMEOUT_MINS * 60_000;
  let result = await settlePr(pr, deadline, onTick);

  // One catch-up merge of main into the branch, no more. CI proved the branch green against
  // an older base, and a second pass would mean another loop is merging faster than this one
  // can land, which is a situation for a human rather than a retry.
  if (result.outcome === 'green' && result.detail.mergeStateStatus === 'BEHIND') {
    console.error('branch is behind main, updating it and re-checking');
    const updated = gh(['api', '-X', 'PUT', `${pullPath(pr)}/update-branch`]);
    if (updated.status !== 0) {
      out(
        {
          ok: false,
          action: 'merge',
          pr,
          outcome: 'blocked',
          reason: `behind main and the branch update failed: ${updated.stderr?.trim()}`,
        },
        EXIT.blocked,
      );
    }
    await sleep(POLL_SECS);
    result = await settlePr(pr, deadline, onTick);
  }

  const base = { action: 'merge', pr: result.detail?.url ?? pr, checks: checkSummaries(result.checks) };

  if (result.outcome === 'blocked') {
    out({ ok: false, ...base, outcome: 'blocked', reason: result.reason }, EXIT.blocked);
  }
  if (result.outcome === 'red') {
    out(
      {
        ok: false,
        ...base,
        outcome: 'red',
        failing: checkSummaries(result.failing),
        reason: 'CI is red on this PR.',
      },
      EXIT.red,
    );
  }
  if (result.outcome === 'timeout') {
    out(
      {
        ok: false,
        ...base,
        outcome: 'timeout',
        pending: checkSummaries(result.pending),
        waitingFor: result.waitingFor,
        reason: `Checks did not settle within ${TIMEOUT_MINS} minutes.`,
      },
      EXIT.timeout,
    );
  }

  const method = mergeMethod(ghApi(REPO));
  if (!method) fail('The repository allows no merge method.');
  const merged = gh(['api', '-X', 'PUT', `${pullPath(pr)}/merge`, '-f', `merge_method=${method}`, '-f', `sha=${result.detail.headRefOid}`]);
  if (merged.status !== 0) {
    fail(`Checks were green but the merge failed: ${merged.stderr?.trim() || 'unknown error'}`);
  }
  // The remote branch only; a repository that deletes head branches itself makes this a no-op that fails.
  // A fork's branch is not ours: a base-repo branch of the same name must survive.
  if (result.detail.headInBaseRepo) {
    const ref = result.detail.headRefName.split('/').map(encodeURIComponent).join('/');
    gh(['api', '-X', 'DELETE', `${REPO}/git/refs/heads/${ref}`]);
  }

  const after = readPr(pullPath(pr));
  out({
    ok: true,
    ...base,
    outcome: 'merged',
    title: after.title,
    sha: after.headRefOid,
    // False means no workflow gates this diff, only the path filters. Worth seeing in the
    // run log, because it is also what a misconfigured path filter looks like.
    gated: Boolean(result.gated),
  });
}

/**
 * Read at the start of a pass rather than waited on at the end of one. The staging deploy
 * takes minutes, and blocking the loop on it would halve the throughput that auto-merge is
 * for. Catching a broken main one pass late is enough, because the cost being avoided is
 * branching a new ticket off it, not the breakage itself.
 */
async function cmdMainHealth() {
  const { mainWorkflow } = loopConfig();
  const workflow = mainWorkflow ? ['--workflow', mainWorkflow] : [];
  const listed = gh(['run', 'list', ...workflow, '--branch', 'main', '--limit', '1', '--json', 'status,conclusion,headSha,url,createdAt']);
  if (listed.status !== 0) fail(`gh run list: ${listed.stderr.trim()}`);
  const [run] = JSON.parse(listed.stdout);
  if (!run) {
    return out({ ok: true, action: 'main-health', state: 'none', message: 'No Main run yet.' });
  }

  if (run.status !== 'completed') {
    return out({ ok: true, action: 'main-health', state: 'running', run: run.url });
  }

  // `cancelled` on main is a human stopping a deploy; it counts as red.
  const healthy = run.conclusion === 'success';
  const payload = {
    ok: healthy,
    action: 'main-health',
    state: healthy ? 'green' : 'red',
    conclusion: run.conclusion,
    sha: run.headSha,
    run: run.url,
  };

  if (!healthy) {
    payload.error = 'The last Main run failed. Stop the loop and fix main before shipping more.';
    out(payload, EXIT.mainRed);
  }
  out(payload);
}

async function main() {
  switch (command) {
    case 'merge':
      return cmdMerge(target);
    case 'main-health':
      return cmdMainHealth();
    default:
      return fail('Usage: agent-merge.mjs merge <pr> | main-health');
  }
}

main().catch(failWith);
