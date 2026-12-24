// Which comments on the epic PR still need an answer from the loop. Pure: who may direct it comes in as a function.
// The loop posts from the user's own account, so its comments are told apart by a hidden marker, never by author.
// REST does not say whether a thread is resolved, so "answered" means a loop reply names the comment's key.

const MARKER = /<!-- capo:autopilot\b[^>]*-->/;
const ANSWERS = /<!-- capo:autopilot answers=([a-z]+-\d+) -->/g;

export const answerMarker = (key) => `<!-- capo:autopilot answers=${key} -->`;
const byLoop = (comment) => MARKER.test(comment.body ?? '');
const text = (comment) => ({ author: comment.user?.login ?? null, body: comment.body ?? '', url: comment.html_url });

function threadsOf(comments) {
  const threads = new Map();
  for (const comment of [...comments].sort((a, b) => a.id - b.id)) {
    const root = comment.in_reply_to_id ?? comment.id;
    threads.set(root, [...(threads.get(root) ?? []), comment]);
  }
  return threads;
}

export function feedbackFrom({ reviewComments, reviews, issueComments, mayDirect }) {
  const everything = [...reviewComments, ...reviews, ...issueComments];
  const answered = new Set(
    everything
      .filter((comment) => byLoop(comment) && mayDirect(comment.user))
      .flatMap((comment) => [...comment.body.matchAll(ANSWERS)].map((match) => match[1])),
  );
  const fromPeople = (comment) => !byLoop(comment) && Boolean(comment.body?.trim());
  const open = [];
  const ignored = everything
    .filter((comment) => fromPeople(comment) && comment.state !== 'PENDING' && !mayDirect(comment.user))
    .map((comment) => ({ author: comment.user?.login ?? null, url: comment.html_url }));

  for (const [root, comments] of threadsOf(reviewComments)) {
    const last = comments.filter((comment) => fromPeople(comment) && mayDirect(comment.user)).at(-1);
    if (!last || answered.has(`thread-${last.id}`)) continue;
    open.push({
      key: `thread-${last.id}`,
      kind: 'thread',
      root,
      path: last.path,
      line: last.line ?? last.original_line ?? null,
      diff: comments[0].diff_hunk ?? null,
      url: last.html_url,
      comments: comments.filter((comment) => byLoop(comment) || mayDirect(comment.user)).map(text),
    });
  }
  for (const [kind, list] of [
    ['review', reviews.filter((review) => review.state !== 'PENDING')],
    ['comment', issueComments],
  ]) {
    for (const comment of list) {
      const key = `${kind}-${comment.id}`;
      if (!fromPeople(comment) || !mayDirect(comment.user) || answered.has(key)) continue;
      open.push({ key, kind, url: comment.html_url, comments: [text(comment)] });
    }
  }
  return { open, ignored };
}
