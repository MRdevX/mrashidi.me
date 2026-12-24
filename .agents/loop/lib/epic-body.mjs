// The text the loop writes on an epic PR: the Progress block in the description and one comment per landed ticket.
// The markers are HTML comments, so GitHub hides them. They are how a later run finds what it already wrote.

const START = /<!-- capo:progress(?: finished=([0-9a-f]+))? -->/;
const END = '<!-- capo:progress:end -->';

const STATUSES = { landed: 'Landed', in_progress: 'In progress', parked: 'Parked', waiting: 'Waiting' };
const IN_PROGRESS = '**In progress, do not merge yet.** Each landed ticket passed its own checks; the full gate runs at the end.';

export const FINISHED = '**Finished.** The full gate and the review of the combined diff passed.';
export const notFinished = (reason) => `**Not finished:** ${reason}`;

const cell = (text) => String(text ?? '').replace(/\s*\n\s*/g, ' ').replaceAll('|', '\\|').trim();
const table = (header, rows) =>
  [`| ${header.join(' | ')} |`, `| ${header.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n');

function splitBody(body) {
  const text = body ?? '';
  const start = START.exec(text);
  if (!start) return { before: text.trim(), block: null, after: '', finished: null };
  const end = text.indexOf(END, start.index);
  const stop = end === -1 ? text.length : end + END.length;
  return {
    before: text.slice(0, start.index).trim(),
    block: text.slice(start.index, stop),
    after: text.slice(stop).trim(),
    finished: start[1] ?? null,
  };
}

const joinBody = (...parts) => `${parts.filter(Boolean).join('\n\n')}\n`;

export const finishedSha = (body) => splitBody(body).finished;

export function checkTickets(tickets) {
  if (!Array.isArray(tickets) || tickets.length === 0) return 'tickets must be a list of {id, title, status}';
  const wrong = tickets.find((ticket) => !ticket.id || !ticket.title || !STATUSES[ticket.status]);
  return wrong ? `ticket ${JSON.stringify(wrong)} needs an id, a title and a status of ${Object.keys(STATUSES).join(', ')}` : null;
}

function progressBlock(tickets, diffUrl) {
  const count = (status) => tickets.filter((ticket) => ticket.status === status).length;
  const parked = count('parked');
  const rows = tickets.map((ticket) => {
    const url = ticket.status === 'landed' ? diffUrl(ticket.id) : null;
    const status = STATUSES[ticket.status] + (ticket.note ? `: ${ticket.note}` : '');
    return [`${ticket.id} ${ticket.title}`, status, url ? `[diff](${url})` : ''];
  });
  const references = tickets.filter((ticket) => ticket.status === 'landed' && ticket.reference).map((ticket) => ticket.reference);
  return [
    '<!-- capo:progress -->\n## Progress',
    IN_PROGRESS,
    `${count('landed')} of ${tickets.length} tickets landed${parked ? `, ${parked} parked` : ''}.`,
    table(['Ticket', 'Status', 'Review'], rows),
    references.join('\n'),
    END,
  ]
    .filter(Boolean)
    .join('\n\n');
}

// Everything outside the block is kept as it is: a person may have edited it.
export function withProgress(body, { overview, tickets, diffUrl }) {
  const { before, after } = splitBody(body);
  return joinBody(before || `## Overview\n\n${overview ?? ''}`.trim(), progressBlock(tickets, diffUrl), after);
}

export function withFinish(body, { prose, state, sha }) {
  const { before, block, after } = splitBody(body);
  if (!block) return null;
  const closed = block
    .replace(START, sha ? `<!-- capo:progress finished=${sha} -->` : '<!-- capo:progress -->')
    .replace(/^\*\*(?:In progress|Finished|Not finished)\b.*$/m, () => state);
  return joinBody(prose?.trim() || before, closed, after);
}

export const ticketMarker = (id, sha) => `<!-- capo:autopilot ticket=${id} sha=${sha} -->`;

export function ticketComment({ id, title, gate, follow_ups: followUps = [], summary = {} }, { sha, url }) {
  const { changes = [], test = [], look_closely: lookClosely = [] } = summary;
  return [
    `### ${id} ${title}`,
    `[Review only this ticket](${url})`,
    changes.length > 0 && table(['Area', 'Before', 'After'], changes.map((row) => [row.area, row.before, row.after])),
    lookClosely.length > 0 && `**Look closely at**\n\n${lookClosely.map((line) => `- ${line}`).join('\n')}`,
    test.length > 0 && `**How to test**\n\n${test.map((line, index) => `${index + 1}. ${line}`).join('\n')}`,
    gate && `Gate: \`${gate}\``,
    followUps.length > 0 && `Follow-ups: ${followUps.join(', ')}`,
    ticketMarker(id, sha),
  ]
    .filter(Boolean)
    .join('\n\n');
}
