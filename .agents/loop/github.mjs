#!/usr/bin/env node
// GitHub issues for the ticket loop and ticket refine, with the same commands and JSON as
// linear.mjs. Uses REST through `gh api` only: cloud sessions block GraphQL (`gh issue`, `gh pr`).
// GitHub has no workflow states, so a state is a label (see STATE_LABELS); an issue with none of
// them is `todo`, and closed issues are the first `shipped` or `dropped` state. A move to an open
// state leaves a closed issue closed and its state labels as they are: a merged `Fixes #n` closes
// the issue before the loop moves it to In Review, and reopening it would undo the ship.
//
//   whoami                                   -> the gh user; exit 3 when gh is not signed in
//   graph <#epic> [--order #a,#b]            -> rank input for `agent-loop.mjs rank`, every level below the epic
//   queue                                    -> rank input for workspace mode
//   issue <#n>                               -> description, relations, latest comment
//   update <#n> [--state S] [--assignee me|none] [--title T]
//          [--add-label L]... [--remove-label L]... [--blocked-by #x]...
//          [--description-file F | --patch-file F]
//   comment <#n> --body-file F
//   create --title T --description-file F [--parent #n] [--state S] [--label L]... [--blocked-by #x]...
//
// Exit codes: 0 ok, 1 error, 3 gh not signed in.

import { fail, failWith, LOOP_PARK_MARKER, out, parseArgs, TRACKER_EXIT } from './lib/cli.mjs';
import { loopConfigOrFail } from './lib/config.mjs';
import { CURRENT_REPO as repo, gh, ghApi } from './lib/gh.mjs';
import { assigneeChoice, descriptionChange, orderOf, readText } from './lib/tracker-args.mjs';
import { descendants } from './lib/tree.mjs';

const EXIT = TRACKER_EXIT;

const config = loopConfigOrFail();
const { states, readyLabel } = config;

const STATE_LABELS = {
  [states.backlog]: 'backlog',
  [states.inProgress]: 'in-progress',
  [states.inReview]: 'in-review',
  [states.blocked]: 'blocked',
};
const LABEL_STATES = Object.fromEntries(Object.entries(STATE_LABELS).map(([s, l]) => [l, s]));

const api = (method, path, body) => ghApi(path, { method, body });
const list = (path) => ghApi(`${path}${path.includes('?') ? '&' : '?'}per_page=100`, { paginate: true });
const labelNames = (issue) => issue.labels.map((label) => label.name);

function issueNumber(id) {
  if (!config.id.exact.test(id ?? '')) fail(`Not a GitHub issue id: ${id} (expected like #12)`);
  return config.id.number(id);
}

function statusOf(issue) {
  if (issue.state === 'closed') {
    return issue.state_reason === 'completed' ? states.shipped[0] : states.dropped[0];
  }
  const label = labelNames(issue).find((name) => LABEL_STATES[name]);
  return label ? LABEL_STATES[label] : states.todo;
}

function slug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50)
    .replace(/-$/, '');
}

function branchFor(issue) {
  return `feature/${issue.number}-${slug(issue.title)}`;
}

function blockersOf(issue) {
  if (issue.issue_dependencies_summary?.total_blocked_by === 0) return [];
  return list(`${repo}/issues/${issue.number}/dependencies/blocked_by`).map((blocker) => `#${blocker.number}`);
}

function latestComment(issue) {
  if (issue.comments === 0) return null;
  if (!issue.comments) return list(`${repo}/issues/${issue.number}/comments`).at(-1) ?? null;
  return api('GET', `${repo}/issues/${issue.number}/comments?per_page=1&page=${issue.comments}`).at(-1) ?? null;
}

function me() {
  return api('GET', 'user').login;
}

function rankNode(issue) {
  const status = statusOf(issue);
  return {
    id: `#${issue.number}`,
    title: issue.title,
    status,
    labels: labelNames(issue),
    priority: 0,
    assignee: issue.assignee?.login ?? null,
    hasChildren: childrenCount(issue) > 0,
    blockedBy: blockersOf(issue),
    branch: branchFor(issue),
    startedAt: status === states.inProgress ? issue.updated_at : null,
    lastCommentByLoop:
      status === states.blocked
        ? (latestComment(issue)?.body.startsWith(LOOP_PARK_MARKER) ?? false)
        : false,
  };
}

function whoami() {
  const user = gh(['api', 'user']);
  if (user.status !== 0) fail(`gh is not signed in; run \`gh auth login\`. ${user.stderr.trim()}`, EXIT.noAuth);
  out({ ok: true, me: JSON.parse(user.stdout).login, repo: api('GET', repo).full_name });
}

function childrenCount(issue) {
  return issue.sub_issues_summary?.total ?? 0;
}

async function graph(args) {
  const epic = issueNumber(args.positional[0]);
  const order = orderOf(args);
  const tree = await descendants(list(`${repo}/issues/${epic}/sub_issues`), {
    childrenOf: (issue) => list(`${repo}/issues/${issue.number}/sub_issues`),
    hasChildren: (issue) => childrenCount(issue) > 0,
    key: (issue) => issue.number,
  });
  const issues = tree.map(rankNode);
  out({ mode: 'project', me: me(), order, issues });
}

function queue() {
  const issues = list(`${repo}/issues?state=open&assignee=none&labels=${encodeURIComponent(readyLabel)}`)
    .filter((issue) => !issue.pull_request)
    .map(rankNode)
    .filter((issue) => issue.status === states.todo);
  out({ mode: 'workspace', me: me(), order: [], issues });
}

function issue(args) {
  const n = issueNumber(args.positional[0]);
  const data = api('GET', `${repo}/issues/${n}`);
  const comment = latestComment(data);
  out({
    ok: true,
    id: `#${n}`,
    title: data.title,
    status: statusOf(data),
    labels: labelNames(data),
    assignee: data.assignee?.login ?? null,
    branch: branchFor(data),
    parent: parentOf(n),
    children: childrenCount(data) > 0
      ? list(`${repo}/issues/${n}/sub_issues`).map((child) => ({ id: `#${child.number}`, title: child.title }))
      : [],
    blockedBy: blockersOf(data),
    description: data.body ?? '',
    latestComment: comment ? { body: comment.body, author: comment.user.login, at: comment.created_at } : null,
  });
}

function parentOf(n) {
  const result = gh(['api', `${repo}/issues/${n}/parent`]);
  if (result.status === 0) return `#${JSON.parse(result.stdout).number}`;
  if (/HTTP 404/.test(result.stderr)) return null;
  fail(`gh api ${repo}/issues/${n}/parent: ${result.stderr.trim()}`);
}

function stateChange(target) {
  if (states.shipped.includes(target)) return { state: 'closed', state_reason: 'completed', label: null };
  if (states.dropped.includes(target)) return { state: 'closed', state_reason: 'not_planned', label: null };
  if (target === states.todo) return { state: 'open', label: null };
  if (STATE_LABELS[target]) return { state: 'open', label: STATE_LABELS[target] };
  fail(`Unknown state "${target}". Known: ${[states.todo, ...Object.keys(STATE_LABELS), ...states.shipped, ...states.dropped].join(', ')}`);
}

function resolveIssues(ids) {
  return ids.map((id) => api('GET', `${repo}/issues/${issueNumber(id)}`));
}

function addBlockers(n, blockers, existing = []) {
  for (const blocker of blockers) {
    if (existing.includes(`#${blocker.number}`)) continue;
    api('POST', `${repo}/issues/${n}/dependencies/blocked_by`, { issue_id: blocker.id });
  }
}

function update(args) {
  const n = issueNumber(args.positional[0]);
  const assignee = assigneeChoice(args);
  const describe = descriptionChange(args);
  const current = api('GET', `${repo}/issues/${n}`);
  const body = describe(current.body);
  const blockers = resolveIssues(args.many('blocked-by'));
  let labels = labelNames(current);
  const patch = {};

  if (args.one('title')) patch.title = args.one('title');
  if (body !== undefined) patch.body = body;
  let keptClosed = false;
  if (args.one('state')) {
    const change = stateChange(args.one('state'));
    if (current.state === 'closed' && change.state === 'open') {
      keptClosed = true;
    } else {
      labels = labels.filter((name) => !LABEL_STATES[name]);
      if (change.label) labels.push(change.label);
      patch.state = change.state;
      if (change.state_reason) patch.state_reason = change.state_reason;
    }
  }
  labels = labels.filter((name) => !args.many('remove-label').includes(name));
  labels.push(...args.many('add-label').filter((name) => !labels.includes(name)));
  patch.labels = labels;

  if (assignee === 'me') patch.assignees = [me()];
  if (assignee === 'none') patch.assignees = [];

  const updated = api('PATCH', `${repo}/issues/${n}`, patch);
  addBlockers(n, blockers, blockers.length ? blockersOf(current) : []);
  out({
    ok: true,
    id: `#${n}`,
    status: statusOf(updated),
    labels: labelNames(updated),
    ...(keptClosed ? { note: `#${n} is closed; left closed instead of moving it to ${args.one('state')}` } : {}),
  });
}

function comment(args) {
  const n = issueNumber(args.positional[0]);
  const bodyFile = args.one('body-file');
  if (!bodyFile) fail('comment needs a body file: comment #n --body-file F');
  const created = api('POST', `${repo}/issues/${n}/comments`, { body: readText(bodyFile) });
  out({ ok: true, id: `#${n}`, url: created.html_url });
}

function create(args) {
  const title = args.one('title');
  const descriptionFile = args.one('description-file');
  if (!title || !descriptionFile) fail('create needs --title and --description-file');
  const change = stateChange(args.one('state') ?? states.backlog);
  const labels = [...args.many('label'), ...(change.label ? [change.label] : [])];
  const [parent] = resolveIssues(args.many('parent').slice(-1));
  const blockers = resolveIssues(args.many('blocked-by'));
  const created = api('POST', `${repo}/issues`, {
    title,
    body: readText(descriptionFile),
    labels,
  });
  if (parent) api('POST', `${repo}/issues/${parent.number}/sub_issues`, { sub_issue_id: created.id });
  addBlockers(created.number, blockers);
  out({ ok: true, id: `#${created.number}`, url: created.html_url, branch: branchFor(created) });
}

const commands = { whoami, graph, queue, issue, update, comment, create };
const [command, ...argv] = process.argv.slice(2);
if (!commands[command]) {
  fail('Usage: github.mjs whoami | graph <#epic> | queue | issue <#n> | update <#n> … | comment <#n> … | create …');
}
await Promise.resolve()
  .then(() => commands[command](parseArgs(argv)))
  .catch(failWith);
