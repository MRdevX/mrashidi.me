// A pull request read over REST, in the shape `gh pr view --json` gives: cloud sessions block `gh pr` (GraphQL).

export function prRef(pr) {
  const text = String(pr ?? '').trim();
  const bare = /^#?(\d+)$/.exec(text);
  if (bare) return { repo: null, number: Number(bare[1]) };
  const url = /github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)(?:[/?#].*)?$/.exec(text);
  return url ? { repo: url[1], number: Number(url[2]) } : null;
}

function changesRequested(reviews) {
  const latest = new Map();
  for (const review of reviews) {
    if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) latest.set(review.user?.login, review.state);
  }
  return [...latest.values()].includes('CHANGES_REQUESTED');
}

export function pullRequestFrom(pull, reviews) {
  return {
    number: pull.number,
    url: pull.html_url,
    title: pull.title,
    state: pull.merged_at ? 'MERGED' : pull.state === 'closed' ? 'CLOSED' : 'OPEN',
    isDraft: Boolean(pull.draft),
    mergeable: pull.mergeable === false ? 'CONFLICTING' : pull.mergeable ? 'MERGEABLE' : 'UNKNOWN',
    mergeStateStatus: String(pull.mergeable_state ?? 'unknown').toUpperCase(),
    reviewDecision: changesRequested(reviews) ? 'CHANGES_REQUESTED' : null,
    headRefName: pull.head.ref,
    headRefOid: pull.head.sha,
    headInBaseRepo: Boolean(pull.head.repo) && pull.head.repo.full_name === pull.base?.repo?.full_name,
  };
}
