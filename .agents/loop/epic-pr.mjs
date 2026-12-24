#!/usr/bin/env node
// The epic's pull request: opened as a draft when the first ticket lands, updated with each ticket, and marked ready
// at the end. The branch itself is pushed by `agent-loop.mjs epic push`; run that first.
//
//   status   <branch>                 -> the PR, its state, whether Finish still has to run, and `checks`, the PR's
//                                        checks when the config lists `requiredChecks` (else null)
//   publish  <branch> --data <file>   -> open or update the PR, and comment on the ticket that landed
//                                        {title, overview, pr?, tickets: [{id, title, status, note?, reference?}],
//                                         landed?: {id, title, gate, follow_ups, summary}}
//   feedback <branch>                 -> review comments that need an answer, from people who may write to the repo
//   reply    <branch> --data <file>   -> answer them: [{key, body}], with the keys `feedback` gave
//   finish   <branch> [--title <t>] [--body-file <file>] [--draft-reason <text>] [--gate red]
//                                     -> close the Progress block and mark the PR ready, or say why it stays a draft
//
// Every command can be run again: hidden markers in the PR say what was already written.
//
// REST only, apart from the draft switch, which GitHub offers through GraphQL alone (`gh pr ready`). Cloud sessions
// block that, so a failed switch is reported in `note` and is not an error.
//
// Exit codes: 0 ok, 1 error, 3 the PR given as `pr` is no longer open.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { epicChecks } from './lib/checks.mjs';
import { fail, failWith, MAX_BUFFER, out, parseArgs } from './lib/cli.mjs';
import { checkoutRoot, loopConfigOrFail } from './lib/config.mjs';
import { checkTickets, FINISHED, finishedSha, notFinished, ticketComment, ticketMarker, withFinish, withProgress } from './lib/epic-body.mjs';
import { CURRENT_REPO, gh, ghApi } from './lib/gh.mjs';
import { mergedKeysIn } from './lib/issue-refs.mjs';
import { readChecks } from './lib/merge-gate.mjs';
import { answerMarker, feedbackFrom } from './lib/pr-feedback.mjs';
import { prRef } from './lib/pull-request.mjs';

const EXIT = { ok: 0, error: 1, gone: 3 };
const BASE = 'main';
const { id: ids, requiredChecks = [] } = loopConfigOrFail();
const args = parseArgs(process.argv.slice(2));
const [command, branch] = args.positional;

const listAll = (path) => ghApi(`${path}?per_page=100`, { paginate: true });
const pullPath = (pull) => `${CURRENT_REPO}/pulls/${pull.number}`;
const commentsPath = (pull) => `${CURRENT_REPO}/issues/${pull.number}/comments`;
const stateOf = (pull) => (pull.merged_at ? 'MERGED' : pull.state === 'closed' ? 'CLOSED' : 'OPEN');

function git(gitArgs) {
  const result = spawnSync('git', gitArgs, { cwd: checkoutRoot, encoding: 'utf8', maxBuffer: MAX_BUFFER });
  return result.status === 0 ? result.stdout.trim() : null;
}

const head = () =>
  git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]) ?? git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branch}`]);

function readJson(flag) {
  const path = args.one(flag);
  if (!path) fail(`${command} needs --${flag} <file>`);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fail(`Could not read ${path}: ${error.message}`);
  }
}

// The open PR of the branch, else its latest one.
function findPull() {
  const pulls = ghApi(`${CURRENT_REPO}/pulls?state=all&per_page=100&head={owner}:${encodeURIComponent(branch)}`) ?? [];
  return pulls.find((pull) => pull.state === 'open') ?? pulls[0] ?? null;
}

function openPull() {
  const pull = findPull();
  if (!pull || stateOf(pull) !== 'OPEN') fail(`${branch} has no open pull request.`);
  return pull;
}

// `gh pr ready`, and `--undo` for back to draft.
function setDraft(pull, draft) {
  if (Boolean(pull.draft) === draft) return null;
  const result = gh(['pr', 'ready', String(pull.number), ...(draft ? ['--undo'] : [])]);
  return result.status === 0 ? null : `Could not mark the PR ${draft ? 'as a draft' : 'ready for review'}: ${result.stderr.trim()}`;
}

// The ticket's own diff, from the merge commit `<subject> (<id>)` that `epic merge` writes.
function landings() {
  const log = git(['log', '--merges', '--format=%H %P%x09%s', `origin/${BASE}..${head()}`]) ?? '';
  const found = new Map();
  for (const line of log.split('\n').filter(Boolean)) {
    const [shas, subject] = line.split('\t');
    const [sha, parent] = shas.split(' ');
    // GitHub's range link takes only commits of the PR; for a ticket that starts on main it wants the word BASE.
    const from = git(['merge-base', '--is-ancestor', parent, `origin/${BASE}`]) === null ? parent : 'BASE';
    for (const id of mergedKeysIn(subject, ids.source)) if (!found.has(id)) found.set(id, { sha, from });
  }
  return found;
}

function createPull(title, body) {
  const create = (draft) =>
    gh(['api', '-X', 'POST', `${CURRENT_REPO}/pulls`, '--input', '-'], { input: JSON.stringify({ title, head: branch, base: BASE, body, draft }) });
  let result = create(true);
  if (result.status !== 0 && /draft pull requests are not supported/i.test(result.stdout + result.stderr)) result = create(false);
  if (result.status !== 0) fail(`Could not open the pull request: ${(result.stderr || result.stdout).trim()}`);
  return JSON.parse(result.stdout);
}

function status() {
  const pull = findPull();
  if (!pull) return out({ ok: true, pr: null, state: null });
  const open = stateOf(pull) === 'OPEN';
  const finished = finishedSha(pull.body);
  const checks = open && requiredChecks.length > 0 ? epicChecks(readChecks(CURRENT_REPO, { headRefOid: pull.head.sha }), requiredChecks) : null;
  out({ ok: true, pr: pull.html_url, state: stateOf(pull), draft: Boolean(pull.draft), needsFinish: open && finished !== head(), checks });
}

function publish() {
  const data = readJson('data');
  const problem = checkTickets(data.tickets);
  if (problem) fail(problem);
  const merged = landings();
  const { landed } = data;
  if (landed && !merged.has(landed.id)) fail(`${landed.id} has no merge commit on ${branch}.`);

  let pull = findPull();
  if (data.pr && prRef(data.pr)?.number !== (pull && stateOf(pull) === 'OPEN' ? pull.number : null)) {
    out({ ok: false, error: `${data.pr} is no longer open.`, pr: data.pr }, EXIT.gone);
  }
  const created = !pull || stateOf(pull) !== 'OPEN';
  if (created) {
    if (!data.title) fail('Opening the pull request needs a title.');
    pull = createPull(data.title, withProgress('', { ...data, diffUrl: () => null }));
  }

  const diffUrl = (id) => {
    const landing = merged.get(id);
    return landing ? `${pull.html_url}/files/${landing.from}..${landing.sha}` : null;
  };
  // Back to draft only when the loop itself had finished it; a person who marked it ready early keeps that.
  const note = !created && finishedSha(pull.body) ? setDraft(pull, true) : null;
  ghApi(pullPath(pull), { method: 'PATCH', body: { body: withProgress(pull.body, { ...data, diffUrl }) } });

  let comment = null;
  if (landed) {
    const landing = merged.get(landed.id);
    const marker = ticketMarker(landed.id, landing.sha);
    const existing = created ? null : listAll(commentsPath(pull)).find((entry) => entry.body?.includes(marker));
    const body = ticketComment(landed, { sha: landing.sha, url: diffUrl(landed.id) });
    comment = (existing ?? ghApi(commentsPath(pull), { method: 'POST', body: { body } })).html_url;
  }
  out({ ok: true, pr: pull.html_url, created, comment, note });
}

function readFeedback(pull) {
  const allowed = new Map();
  const mayDirect = (user) => {
    if (!user || user.type === 'Bot') return false;
    if (!allowed.has(user.login)) {
      const access = ghApi(`${CURRENT_REPO}/collaborators/${user.login}/permission`, { allowFail: true });
      allowed.set(user.login, ['admin', 'write'].includes(access?.permission));
    }
    return allowed.get(user.login);
  };
  return feedbackFrom({
    reviewComments: listAll(`${pullPath(pull)}/comments`),
    reviews: listAll(`${pullPath(pull)}/reviews`),
    issueComments: listAll(commentsPath(pull)),
    mayDirect,
  });
}

function reply() {
  const replies = readJson('data');
  if (!Array.isArray(replies) || replies.some((entry) => !entry.key || !entry.body?.trim())) fail('reply needs a list of {key, body}');
  const pull = openPull();
  const open = new Map(readFeedback(pull).open.map((item) => [item.key, item]));
  const posted = [];
  const skipped = [];
  for (const { key, body } of replies) {
    const item = open.get(key);
    if (!item) {
      skipped.push(key);
      continue;
    }
    const answer = `${body.trim()}\n\n${answerMarker(key)}`;
    // GitHub refuses a thread reply while the same account has an unsubmitted review on the PR, so it falls back.
    const inThread =
      item.kind === 'thread' &&
      ghApi(`${pullPath(pull)}/comments/${item.root}/replies`, { method: 'POST', body: { body: answer }, allowFail: true });
    const comment = inThread || ghApi(commentsPath(pull), { method: 'POST', body: { body: `Re ${item.url}\n\n${answer}` } });
    posted.push({ key, url: comment.html_url });
  }
  out({ ok: true, pr: pull.html_url, posted, skipped });
}

function finish() {
  const pull = openPull();
  const reason = args.one('draft-reason');
  const red = args.one('gate') === 'red';
  if (red && !reason) fail('finish --gate red needs --draft-reason <text>');
  const bodyFile = args.one('body-file');
  // A red gate records no commit, so the next run does Finish again.
  const body = withFinish(pull.body, {
    prose: bodyFile ? readFileSync(bodyFile, 'utf8') : null,
    state: reason ? notFinished(reason.replace(/\s*\n\s*/g, ' ')) : FINISHED,
    sha: red ? null : head(),
  });
  if (!body) fail('The pull request has no Progress block; run publish first.');
  const title = args.one('title');
  ghApi(pullPath(pull), { method: 'PATCH', body: { body, ...(title && { title }) } });
  const note = reason ? null : setDraft(pull, false);
  out({ ok: true, pr: pull.html_url, draft: Boolean(pull.draft) && Boolean(reason || note), note });
}

const COMMANDS = {
  status,
  publish,
  reply,
  finish,
  feedback: () => {
    const pull = openPull();
    out({ ok: true, pr: pull.html_url, ...readFeedback(pull) });
  },
};

try {
  if (!COMMANDS[command] || !branch) fail('Usage: epic-pr.mjs status|publish|feedback|reply|finish <branch> …');
  COMMANDS[command]();
} catch (error) {
  failWith(error);
}
