#!/usr/bin/env node
// Linear for the ticket loop and ticket refine, over the API with LINEAR_API_KEY. The team key,
// ready label and state names come from docs/agent/ticket-loop.json.
// Every command prints JSON. Reads take an id or a project; writes take files for any
// multi-line text so nothing passes through shell quoting.
//
//   whoami                                   -> the key's user; exit 3 when no key is set
//   graph <project|TEAM-epic> [--order …]     -> rank input for `agent-loop.mjs rank`, every level below an epic
//   queue                                    -> rank input for workspace mode
//   issue <TEAM-nn>                          -> description, relations, latest comment
//   update <TEAM-nn> [--state S] [--assignee me|none] [--title T]
//          [--add-label L]... [--remove-label L]... [--blocked-by TEAM-x]...
//          [--description-file F | --patch-file F]
//   comment <TEAM-nn> --body-file F
//   create --project P --title T --description-file F [--parent TEAM-n]
//          [--state S] [--label L]... [--blocked-by TEAM-x]...
//
// Exit codes: 0 ok, 1 error, 3 LINEAR_API_KEY not set.

import { fail, failWith, LOOP_PARK_MARKER, out, parseArgs, TRACKER_EXIT } from './lib/cli.mjs';
import { loadRootEnv, loopConfigOrFail } from './lib/config.mjs';
import {
  allIssues,
  blockersOf,
  gql,
  ISSUE_NODE,
  issueForWrite,
  LIST_PAGE,
  PAGE,
  projectId,
  resolveIssues,
  scopeIssues,
  teamContext,
} from './lib/linear-client.mjs';
import { assigneeChoice, descriptionChange, orderOf, readText } from './lib/tracker-args.mjs';

const EXIT = TRACKER_EXIT;

loadRootEnv();
const config = loopConfigOrFail();
const { states, readyLabel, team: teamKey } = config;

function latest(comments) {
  return comments.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

async function lastCommentByLoop(id) {
  const data = await gql(
    `query($id: String!) { issue(id: $id) { comments(first: ${PAGE}) { nodes { body createdAt } } } }`,
    { id },
  );
  return latest(data.issue.comments.nodes)?.body.startsWith(LOOP_PARK_MARKER) ?? false;
}

async function rankInput(mode, nodes, order) {
  const viewer = await gql('query { viewer { name } }');
  const issues = [];
  for (const node of nodes) {
    issues.push({
      id: node.identifier,
      title: node.title,
      status: node.state.name,
      labels: node.labels.nodes.map((l) => l.name),
      priority: Math.round(node.priority),
      assignee: node.assignee?.name ?? null,
      hasChildren: node.children.nodes.length > 0,
      blockedBy: blockersOf(node),
      branch: node.branchName,
      startedAt: node.startedAt,
      lastCommentByLoop:
        node.state.name === states.blocked ? await lastCommentByLoop(node.identifier) : false,
    });
  }
  return { mode, me: viewer.viewer.name, order, issues };
}

async function graph(args) {
  const [scope] = args.positional;
  if (!scope)
    fail(`graph needs a project or an epic: graph <project|${teamKey}-nn> [--order ${teamKey}-a,${teamKey}-b]`);
  const nodes = await scopeIssues(scope);
  out(await rankInput('project', nodes, orderOf(args)));
}

async function queue() {
  const nodes = await allIssues(
    `query($after: String, $team: String!, $label: String!, $state: String!) { issues(first: ${LIST_PAGE}, after: $after, filter: {
       team: { key: { eq: $team } }, labels: { some: { name: { eq: $label } } },
       state: { name: { eq: $state } }, assignee: { null: true } }) {
       pageInfo { hasNextPage endCursor } nodes { ${ISSUE_NODE} } } }`,
    { team: teamKey, label: readyLabel, state: states.todo },
    (data) => data.issues,
  );
  out(await rankInput('workspace', nodes, []));
}

async function issue(args) {
  const [id] = args.positional;
  if (!id) fail(`issue needs an id: issue ${teamKey}-nn`);
  const { issue: node } = await gql(
    `query($id: String!) { issue(id: $id) {
       identifier title description priority branchName url
       state { name } labels { nodes { name } } assignee { name }
       project { name } team { key } parent { identifier title }
       children(first: ${PAGE}) { nodes { identifier title state { name } } }
       relations(first: 50) { nodes { type relatedIssue { identifier } } }
       inverseRelations(first: 50) { nodes { type issue { identifier } } }
       comments(first: ${PAGE}) { nodes { body createdAt user { name } } } } }`,
    { id },
  );
  const comment = latest(node.comments.nodes);
  out({
    ok: true,
    id: node.identifier,
    title: node.title,
    status: node.state.name,
    labels: node.labels.nodes.map((l) => l.name),
    priority: Math.round(node.priority),
    assignee: node.assignee?.name ?? null,
    project: node.project?.name ?? null,
    team: node.team.key,
    parent: node.parent,
    branch: node.branchName,
    url: node.url,
    children: node.children.nodes.map((c) => ({
      id: c.identifier,
      title: c.title,
      status: c.state.name,
    })),
    blockedBy: blockersOf(node),
    blocks: node.relations.nodes
      .filter((r) => r.type === 'blocks')
      .map((r) => r.relatedIssue.identifier),
    related: [
      ...node.relations.nodes
        .filter((r) => r.type === 'related')
        .map((r) => r.relatedIssue.identifier),
      ...node.inverseRelations.nodes
        .filter((r) => r.type === 'related')
        .map((r) => r.issue.identifier),
    ],
    latestComment: comment && {
      body: comment.body,
      createdAt: comment.createdAt,
      by: comment.user?.name ?? null,
    },
    description: node.description ?? '',
  });
}

async function addBlockers(target, blockers) {
  const existing = new Set(blockersOf(target));
  const added = [];
  for (const blocker of blockers) {
    if (existing.has(blocker.identifier)) continue;
    await gql(
      `mutation($input: IssueRelationCreateInput!) { issueRelationCreate(input: $input) { success } }`,
      { input: { issueId: blocker.id, relatedIssueId: target.id, type: 'blocks' } },
    );
    added.push(blocker.identifier);
  }
  return added;
}

async function assigneeId(value) {
  return value === 'none' ? null : (await gql('query { viewer { id } }')).viewer.id;
}

async function update(args) {
  const [id] = args.positional;
  if (!id) fail(`update needs an id: update ${teamKey}-nn [flags]`);
  const assignee = assigneeChoice(args);
  const describe = descriptionChange(args);
  const target = await issueForWrite(id);
  const blockers = await resolveIssues(args.many('blocked-by'));
  const team = await teamContext(target.team.id);
  const input = {};
  if (args.one('state')) input.stateId = team.stateId(args.one('state'));
  if (assignee) input.assigneeId = await assigneeId(assignee);
  if (args.one('title')) input.title = args.one('title');
  if (args.many('add-label').length)
    input.addedLabelIds = args.many('add-label').map((l) => team.labelId(l));
  if (args.many('remove-label').length)
    input.removedLabelIds = args.many('remove-label').map((l) => team.labelId(l));
  const description = describe(target.description);
  if (description !== undefined) input.description = description;
  if (Object.keys(input).length) {
    await gql(
      `mutation($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success } }`,
      { id: target.id, input },
    );
  }
  const blockersAdded = await addBlockers(target, blockers);
  out({ ok: true, id: target.identifier, updated: Object.keys(input), blockersAdded });
}

async function comment(args) {
  const [id] = args.positional;
  const bodyFile = args.one('body-file');
  if (!id || !bodyFile) fail(`comment needs an id and a body file: comment ${teamKey}-nn --body-file F`);
  const target = await issueForWrite(id);
  await gql(`mutation($input: CommentCreateInput!) { commentCreate(input: $input) { success } }`, {
    input: { issueId: target.id, body: readText(bodyFile) },
  });
  out({ ok: true, id: target.identifier });
}

async function create(args) {
  const project = args.one('project');
  const title = args.one('title');
  const descriptionFile = args.one('description-file');
  if (!project || !title || !descriptionFile) {
    fail('create needs --project, --title and --description-file');
  }
  const teams = await gql(
    `query($key: String!) { teams(filter: { key: { eq: $key } }) { nodes { id } } }`,
    { key: teamKey },
  );
  const teamId = teams.teams.nodes[0]?.id;
  if (!teamId) fail(`No team with key ${teamKey}`);
  const team = await teamContext(teamId);
  const input = {
    teamId,
    title,
    description: readText(descriptionFile),
    projectId: await projectId(project),
    stateId: team.stateId(args.one('state') ?? states.backlog),
    labelIds: args.many('label').map((l) => team.labelId(l)),
  };
  if (args.one('parent')) input.parentId = (await issueForWrite(args.one('parent'))).id;
  const blockers = await resolveIssues(args.many('blocked-by'));
  const data = await gql(
    `mutation($input: IssueCreateInput!) { issueCreate(input: $input) { issue { id identifier branchName url
       inverseRelations(first: 1) { nodes { type issue { identifier } } } } } }`,
    { input },
  );
  const created = data.issueCreate.issue;
  const blockersAdded = await addBlockers(created, blockers);
  out({
    ok: true,
    id: created.identifier,
    branch: created.branchName,
    url: created.url,
    blockersAdded,
  });
}

async function whoami() {
  const data = await gql('query { viewer { name } organization { urlKey } }');
  out({ ok: true, user: data.viewer.name, workspace: data.organization.urlKey });
}

const COMMANDS = { whoami, graph, queue, issue, update, comment, create };

const [command, ...rest] = process.argv.slice(2);
const run = COMMANDS[command];
if (!run) fail(`Usage: linear.mjs <${Object.keys(COMMANDS).join('|')}> ...`);
if (!process.env.LINEAR_API_KEY) {
  fail(
    'LINEAR_API_KEY is not set. Put it in the main checkout .env (see docs/agent/ticket-loop.md), or use the Linear MCP.',
    EXIT.noAuth,
  );
}
await run(parseArgs(rest)).catch(failWith);
