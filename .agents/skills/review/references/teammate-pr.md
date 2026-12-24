# Reviewing a teammate's PR: doc, delivery, re-review

Steps 6 to 8 of `/review` in `pr` and `group` mode. Steps 1 to 5 are in [`SKILL.md`](../SKILL.md); a `self` review never needs this file.

## 6. Review doc

Always and without asking: build a document (a Claude Doc when the docs connector is available: skeleton first, open it, then one section per call) so the user understands the whole PR and what will be posted before anything goes to GitHub.

Sections, in this order:

1. **In plain words**: what the PR does and why, in 3 to 5 sentences someone who never opened the code can follow (who is affected, what changes for them), then at least one visual: a flow or sequence diagram of the real mechanism, before and after when behaviour changes. Add a chart only when there are numbers worth comparing (lines per area, before/after counts). The reader should understand the change before seeing any finding.
2. **Summary**: the recommended verdict, then one table, ranked as in step 7: # · Blocker / Should fix / Suggestion / Question · one line · evidence (code, logs, error tracker, repro) · `file:line`.
3. **What the PR does**: each change as a numbered item, plus a diagram of the real mechanism it touches (call path, job lifecycle, where data lands). Mark what is new or changed.
4. **One section per comment that will post**: what goes wrong, the evidence and how sure (code read, logs, library source, alert config), the fix, a diagram or table whenever the point has a shape (which call to wrap, before/after of where data goes), and the draft comment quoted.
5. **Kept out of GitHub**: a table of the other verified findings (finding · why it matters · where).
6. **Sources**: PR, paired PR, library versions read, alert or deploy files.

In `group` mode this is one tab per PR, behind an Overview tab ([`groups.md`](groups.md)).

Diagrams follow [`visuals.md`](../../../shared/references/visuals.md): real names from code you read, one idea each, and a screenshot read of each before moving on. Same safety rules: no personal or health data, payloads, tokens.

Keep the doc in step with the review. When wording or the verdict changes, update the summary and the quoted comments; after posting, the quotes become "Posted comment" and the summary carries the verdict and the review link.

## 7. Deliver the review

**Draft first, post second.** Show the full draft in chat (body, every comment, verdict) before the command that posts it, so the user approves the exact text ("Leaving the machine" in [`output.md`](../../../shared/references/output.md)). Wording usually changes before findings do, and a posted comment is public.

**Verify before you claim.** A wrong claim in a review costs more trust than a missed finding. Only findings `paulie` returned CONFIRMED (or that you traced to the line yourself) get posted; anything softer is phrased as a question. A rewording drifts from the finding it came from (a draft once said all reply bodies were stored before the PR; only one provider's was), so once the wording is settled, run the accuracy gate in [`writing.md`](../../../shared/references/writing.md) on the final text: every factual sentence against the head SHA, and each claim that changed since verification back to `paulie` (one call per claim, in parallel). REFUTED: fix or drop before the user sees it.

**Don't repeat the thread.** Drop anything already raised in an existing review comment. If you agree with one, say so in that thread (or react), not in a new comment.

**Rank every comment.** Each comment starts with exactly one bold label, so the author can see severity at a glance. Pick the label by the test, not by how strongly you feel about it. When two labels fit, take the lower one.

| Label | Test | Typical |
| --- | --- | --- |
| `**Blocker:**` | Merged as is, a user or operator hits a confirmed break | wrong result, error page, an action that reports success when it failed, a missed acceptance criterion, a broken consumer contract, data lost or corrupted, personal data exposed |
| `**Should fix:**` | A confirmed defect that is still safe to merge | silent failure, a crash on a rare path, code that doesn't do what the PR body says, a risky default |
| `**Suggestion:**` | No defect; better if changed, author's call | a simpler or cheaper way that the author would want to know about |
| `**Question:**` | A fact you checked for and couldn't settle, and the answer changes the label | an unproven data exposure, a behaviour that may be intended. At most one per PR. Say what you checked. Never a fix dressed up as a question |

Order the comments in `review.json` and the doc's summary by label, then by who gets hurt (users before operators before developers). Nits are never posted.

Never post, even when true: requests to split small unrelated changes into another PR, convention nits (import source, comment length, naming), "add tests for X" unless the missing test hides a real bug, "document this in the PR description", low-priority hardening (validation caps, error wording, log format; what is never "hardening" is listed in `security.md`), copy or grammar fixes. Aim for about four comments per PR; above six, re-check each against this list.

**Write it straight.** Respectful means about the code, never the person. It doesn't mean softened. Write as someone sure of the finding, because by now it's verified:

````markdown
**Should fix:** a queue that can't be cleaned is only logged and the job still completes, so the failure never reaches the error tracker.

```suggestion
      errorTracker.captureException(error);
```
````

1. **Label + what breaks, for whom**, in one or two sentences. Include the one number or line that proves it, but only if it's verified. When the cause sits outside the commented hunk, add a permalink on its own line (`https://github.com/<o>/<r>/blob/<head-sha>/<path>#L10-L14`) so GitHub renders the snippet.
2. **The fix, as an instruction**: "Skip the empty slots." A one-hunk change goes in a `suggestion` block the author can commit in one click (it replaces exactly the commented line range, so anchor the comment on those lines). A bigger fix is one sentence, not a code dump. Don't ask permission for a fix ("Could we…?", "Maybe…?", "Worth…"). Asking is for Questions only.
3. **The source only when it isn't the code**: a linked error-tracker issue or log query, or "Reproduced locally". Findings from reading the code carry no "from reading the code" line, because every posted statement is already verified. Longer proof goes in `<details><summary>How I checked</summary>…</details>`.

Leave out: thanks and praise, "something to be aware of", "not blocking" (the label already says so), restating the diff, guesses about how the author tested, hedges ("probably", "I think", "seems", "likely", "might"). If a sentence needs a hedge, it isn't verified: go back to step 4 or cut it. No rule-file citations. The same bug in a sibling file is "Same at line 120" or "Same in `x.ts`", not a second comment. GitHub syntax: [`writing.md`](../../../shared/references/writing.md).

**Review body.** The inline comments carry the detail, so the body doesn't repeat them. It is one line with the verdict and the tally: `Approving: 2 suggestions.`, `Commenting: 2 should-fix, 1 question.` or `Requesting changes: 1 blocker, 1 should-fix.` When requesting changes, follow that line with a `> [!IMPORTANT]` alert listing each blocker in one line with `(file:line)`. Nothing else: no thanks, no list of suggestions. A point on a file the PR doesn't touch can't go inline, so it goes in the body as one labelled line. In a re-review, each earlier Blocker or Should fix that is still open gets one labelled line too, and the alert lists only new blockers, so it is left out when there are none (step 8). When paired PRs share a bug, the comment goes where the fix belongs and the other PR's body gets one line pointing there.

**Lint and preview.** Write the review to `review.json` (shape in [`review-posting.md`](../../../shared/references/review-posting.md)), run [`draft-lint.py`](../../../shared/scripts/draft-lint.py) `review.json`, and fix everything it flags before showing the draft.

**Verdict.**

- **Approve** only when nothing posted is a Blocker or Should fix: Suggestions and a Question at most.
- **Comment** when the worst label posted is Should fix. The author has fixes to make, but nothing blocks the merge.
- **Request changes** only with at least one real blocker in that PR's own code. A paired PR whose code is fine gets approved even when its partner has a blocker; its body points to the partner. Request changes on both only when the clean one can ship on its own and would expose the break (when the UI cannot work without the backend's endpoints, blocking it only adds noise).

Recommend it with the draft; it is part of what the user confirms.

**Post.** Submit the review with its verdict as `event` (`APPROVE`, `REQUEST_CHANGES` or `COMMENT`); the author sees it at once. Post as `PENDING` (no `event`) only when the user wants to submit it themselves. Then update the doc and remove the worktree. Mechanics and gotchas: [`review-posting.md`](../../../shared/references/review-posting.md).

## 8. Re-review

When the author pushed after the user's review ("re-review #n", or step 1 found their earlier review):

1. Review only what the author changed since the user's last review. "Re-review range" in [`review-posting.md`](../../../shared/references/review-posting.md) finds that review and gives the fixed point and head to use, also after a force-push or a merge of the base.
2. Pull their threads (GraphQL `reviewThreads`, query in [`review-posting.md`](../../../shared/references/review-posting.md)) and give each unresolved one a row:

   | Thread | Status | Evidence |
   | --- | --- | --- |
   | Errors only logged (`clean.ts`) | Fixed / Not fixed / Answered / Disagreed | the commit or reply that decides it |

   **Fixed** means the problem is gone, not only that the line changed; check with `paulie` when that isn't obvious.
3. Draft the replies:
   - **Fixed**: reply "Fixed in <commit link>." and resolve the thread.
   - **Not fixed**, a Blocker or Should fix: no new comment and no reply. It gets one line in the review body with its label and a link to the thread: `**Should fix:** still open: failed cleans are only logged ([thread](url)).` It counts in the tally and the verdict like a new comment. A Suggestion or Question the author left alone is dropped: nothing is posted and its thread stays as it is.
   - **Answered or Disagreed**: if the reason holds, one line accepting it ("Makes sense, leaving it."); if it doesn't, one reply with the evidence. Anything that decides the verdict goes to the user first.
4. New findings come only from that range, through steps 3 to 7. The findings table holds only these; open threads stay in the table above. Update the review doc from the first review if there is one, and build none when nothing new was found.
5. Verdict: Approve once no Blocker or Should fix is left open, Comment while only Should fix is. Same rule as step 7: the user sees every reply, resolve and the verdict before anything posts.

Replying to reviewers on the user's own PRs is in [`pr-responding.md`](../../../shared/references/pr-responding.md).
