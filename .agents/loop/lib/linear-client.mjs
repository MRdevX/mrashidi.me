import { fail } from './cli.mjs';
import { descendants } from './tree.mjs';

const API = 'https://api.linear.app/graphql';
export const PAGE = 100;
export const LIST_PAGE = 25;

// The key is read on each call: linear.mjs loads it from the root .env after the imports have run.
export async function gql(query, variables = {}) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: process.env.LINEAR_API_KEY },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) return fail(`Linear API ${res.status}: ${await res.text()}`);
  const body = await res.json();
  if (body.errors) return fail(`Linear API: ${JSON.stringify(body.errors)}`);
  return body.data;
}

export const ISSUE_NODE = `
  id identifier title priority startedAt branchName
  state { name } labels(first: 10) { nodes { name } } assignee { name }
  children(first: 1) { nodes { id } }
  inverseRelations(first: 20) { nodes { type issue { identifier } } }
`;

export function blockersOf(node) {
  return node.inverseRelations.nodes
    .filter((r) => r.type === 'blocks')
    .map((r) => r.issue.identifier);
}

export async function allIssues(query, variables, pick) {
  const nodes = [];
  let after = null;
  do {
    const page = pick(await gql(query, { ...variables, after }));
    nodes.push(...page.nodes);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return nodes;
}

export async function projectId(name) {
  const data = await gql(
    `query($name: String!) { projects(filter: { or: [{ name: { eqIgnoreCase: $name } }, { slugId: { eq: $name } }] }) { nodes { id name } } }`,
    { name },
  );
  const [project, extra] = data.projects.nodes;
  if (!project) fail(`No Linear project named ${name}`);
  if (extra)
    fail(
      `More than one project matches ${name}: ${data.projects.nodes.map((p) => p.name).join(', ')}`,
    );
  return project.id;
}

async function childIssues(identifier) {
  return allIssues(
    `query($id: String!, $after: String) { issue(id: $id) { children(first: ${LIST_PAGE}, after: $after) {
       pageInfo { hasNextPage endCursor } nodes { ${ISSUE_NODE} } } } }`,
    { id: identifier },
    (data) => data.issue.children,
  );
}

export async function scopeIssues(scope) {
  if (/^[A-Z][A-Z0-9]*-\d+$/.test(scope)) {
    return descendants(await childIssues(scope), {
      childrenOf: (node) => childIssues(node.identifier),
      hasChildren: (node) => node.children.nodes.length > 0,
      key: (node) => node.identifier,
    });
  }
  const id = await projectId(scope);
  return allIssues(
    `query($id: String!, $after: String) { project(id: $id) { issues(first: ${LIST_PAGE}, after: $after) {
       pageInfo { hasNextPage endCursor } nodes { ${ISSUE_NODE} } } } }`,
    { id },
    (data) => data.project.issues,
  );
}

export async function teamContext(teamId) {
  const data = await gql(
    `query($id: String!) { team(id: $id) { id key states { nodes { id name } } } issueLabels(first: 250) { nodes { id name team { id } } } }`,
    { id: teamId },
  );
  const states = data.team.states.nodes;
  const labels = data.issueLabels.nodes.filter((l) => !l.team || l.team.id === teamId);
  return {
    stateId(name) {
      const state = states.find((s) => s.name.toLowerCase() === name.toLowerCase());
      if (!state)
        fail(
          `Team ${data.team.key} has no state "${name}". Known: ${states.map((s) => s.name).join(', ')}`,
        );
      return state.id;
    },
    labelId(name) {
      const label = labels.find((l) => l.name.toLowerCase() === name.toLowerCase());
      if (!label) fail(`No label "${name}" for team ${data.team.key}`);
      return label.id;
    },
  };
}

export async function issueForWrite(id) {
  const data = await gql(
    `query($id: String!) { issue(id: $id) { id identifier description team { id }
       inverseRelations(first: 50) { nodes { type issue { identifier } } } } }`,
    { id },
  );
  if (!data.issue) fail(`No Linear issue ${id}`);
  return data.issue;
}

export const resolveIssues = (ids) => Promise.all(ids.map(issueForWrite));

