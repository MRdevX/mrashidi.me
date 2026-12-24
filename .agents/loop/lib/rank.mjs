// Which tickets the loop may claim, and why the others wait. Pure: git and the file system come in
// as functions, so the decision can be read and tested without a repository.
const STALE_CLAIM_HOURS = 6;
const PRIORITY_NONE_LAST = 5;

function hoursSince(iso) {
  return (Date.now() - new Date(iso).getTime()) / 3_600_000;
}

function priorityRank(priority) {
  return priority === 0 || priority == null ? PRIORITY_NONE_LAST : priority;
}

export function rankGraph(graph, { states, readyLabel, inEpic, checkMain, hasTraces, issueNumber }) {
  const ON_MAIN = new Set(states.shipped);
  const REVIEWED = new Set([states.inReview, ...states.shipped]);
  const DROPPED = new Set(states.dropped);
  const WORKABLE = [states.backlog, states.todo, states.blocked];
  const mode = graph.mode === 'workspace' ? 'workspace' : 'project';
  const order = new Map((graph.order ?? []).map((id, index) => [id, index]));
  const issues = graph.issues ?? [];
  const byId = new Map(issues.map((issue) => [issue.id, issue]));
  const mainCache = new Map();

  const resolved = (blockerId) => {
    const status = byId.get(blockerId)?.status;
    if (DROPPED.has(status) || ON_MAIN.has(status))
      return { ok: true, why: `${blockerId} ${status}` };
    if (inEpic.has(blockerId)) return { ok: true, why: `${blockerId} in ${graph.epicBranch}` };
    if (!mainCache.has(blockerId)) mainCache.set(blockerId, checkMain(blockerId));
    const check = mainCache.get(blockerId);
    return check.onMain
      ? { ok: true, why: `${blockerId} on main (${check.via})` }
      : { ok: false, why: `${blockerId} not merged` };
  };

  const claimable = [];
  const waiting = [];
  const stale = [];
  const merged = [];
  const epics = [];

  for (const issue of issues) {
    if (issue.hasChildren) {
      epics.push(issue.id);
      continue;
    }
    if (REVIEWED.has(issue.status) || DROPPED.has(issue.status)) continue;
    if (inEpic.has(issue.id)) {
      merged.push({ id: issue.id, status: issue.status });
      continue;
    }

    if (issue.status === states.inProgress) {
      const mine = graph.me && issue.assignee === graph.me;
      const idle = issue.startedAt ? hoursSince(issue.startedAt) > STALE_CLAIM_HOURS : false;
      const traces = hasTraces(issue);
      if (mine && idle && !traces) {
        stale.push({
          id: issue.id,
          reason: `claimed ${Math.round(hoursSince(issue.startedAt))}h ago, no branch, no worktree`,
        });
      } else {
        waiting.push({ id: issue.id, reason: 'in progress' });
      }
      continue;
    }

    const labelled = (issue.labels ?? []).includes(readyLabel);
    const parkedByLoop = issue.status === states.blocked && issue.lastCommentByLoop === true;

    if (mode === 'workspace') {
      if (issue.status !== states.todo || !labelled || issue.assignee) {
        waiting.push({
          id: issue.id,
          reason: `${issue.status}${labelled ? '' : `, not ${readyLabel}`}${issue.assignee ? ', assigned' : ''}`,
        });
        continue;
      }
    } else if (issue.status === states.blocked && !parkedByLoop) {
      waiting.push({ id: issue.id, reason: 'blocked by a person' });
      continue;
    } else if (!WORKABLE.includes(issue.status) || issue.assignee) {
      waiting.push({
        id: issue.id,
        reason: `${issue.status}${issue.assignee ? ', assigned' : ''}`,
      });
      continue;
    }

    const blockers = (issue.blockedBy ?? []).map(resolved);
    const unresolved = blockers.filter((b) => !b.ok);
    if (unresolved.length > 0) {
      waiting.push({ id: issue.id, reason: unresolved.map((b) => b.why).join('; ') });
      continue;
    }

    claimable.push({
      id: issue.id,
      title: issue.title,
      status: issue.status,
      branch: issue.branch ?? null,
      parked: parkedByLoop,
      priority: issue.priority ?? 0,
      blockers: blockers.map((b) => b.why),
    });
  }

  claimable.sort(
    (a, b) =>
      priorityRank(a.priority) - priorityRank(b.priority) ||
      (order.get(a.id) ?? Number.POSITIVE_INFINITY) -
        (order.get(b.id) ?? Number.POSITIVE_INFINITY) ||
      issueNumber(a.id) - issueNumber(b.id) ||
      a.id.localeCompare(b.id),
  );

  return { mode, claimable, waiting, stale, merged, epics };
}
