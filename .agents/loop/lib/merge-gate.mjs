import { checksFrom, verdict } from './checks.mjs';
import { ghApi } from './gh.mjs';
import { pullRequestFrom } from './pull-request.mjs';

const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));
const listAll = (path) => ghApi(path, { paginate: true });

export function readPr(pullPath) {
  return pullRequestFrom(ghApi(pullPath), listAll(`${pullPath}/reviews?per_page=100`));
}

/**
 * Everything that makes a PR unmergeable regardless of CI. `mergeStateStatus` is deliberately
 * not consulted for the green decision: with no required checks it reports UNSTABLE, which
 * GitHub is happy to merge, for exactly the failing Verify run this script exists to catch.
 */
export function blockedReason(pr) {
  if (pr.state === 'MERGED') return 'already merged';
  if (pr.state === 'CLOSED') return 'closed without merging';
  if (pr.isDraft) return 'still a draft';
  if (pr.mergeable === 'CONFLICTING') return 'conflicts with main';
  if (pr.reviewDecision === 'CHANGES_REQUESTED') return 'a reviewer requested changes';
  return null;
}

// Path-filtered workflows never report, and neither does a run that has not been queued yet: both are an
// empty list. Check runs default to the latest run of each name, as `gh pr checks` shows them.
export function readChecks(repo, detail) {
  const sha = detail.headRefOid;
  const runs = listAll(`${repo}/commits/${sha}/check-runs?per_page=100`).flatMap((page) => page.check_runs);
  const workflows = listAll(`${repo}/actions/runs?head_sha=${sha}&per_page=100`).flatMap((page) => page.workflow_runs);
  const statuses = listAll(`${repo}/commits/${sha}/statuses?per_page=100`);
  const latest = new Map();
  for (const status of statuses) if (!latest.has(status.context)) latest.set(status.context, status);
  return checksFrom(runs, workflows, [...latest.values()]);
}

/**
 * Only GitHub Actions check runs carry a workflow name. Third-party apps installed on the
 * repo report with an empty one, and at least one of those (`[code]smith`) attaches to every
 * PR within seconds of it opening. It is not a gate and must never be mistaken for one:
 * counting it as "a check has arrived" is what would let a PR look green before Verify has
 * been queued.
 */
export const isActionsCheck = (check) => Boolean(check.workflow);

// Polls until the PR is blocked, red, green or past `deadline`. `read()` gives the PR, `checksOf(pr)` its checks.
export async function settle({ read, checksOf, required = [], deadline, pollSecs, graceSecs, onTick, sleep = wait, now = Date.now }) {
  const graceUntil = now() + graceSecs * 1000;

  for (;;) {
    const detail = read();
    const blocked = blockedReason(detail);
    if (blocked) return { outcome: 'blocked', reason: blocked, detail, checks: [] };

    const checks = checksOf(detail);
    const { state, failing, pending, waitingFor } = verdict(checks, required);

    if (state === 'red') return { outcome: 'red', detail, checks, failing };

    // Green with an Actions run on it is green now. Green with nothing but third-party checks
    // means either a PR no dispatched workflow gates, or a run that has not been queued yet,
    // and those two are indistinguishable until the grace window closes.
    const gated = checks.some(isActionsCheck);
    if (state === 'green' && (gated || now() >= graceUntil)) return { outcome: 'green', detail, checks, gated };

    if (now() >= deadline) return { outcome: 'timeout', detail, checks, pending, waitingFor };

    onTick?.({ state, checks, pending, waitingFor });
    await sleep(pollSecs);
  }
}
