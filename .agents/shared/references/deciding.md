# Researching a decision, and when the loop may make it

`meadow` (investigator) researches one open decision and returns the options, a recommendation and its sources. She always informs. Who decides depends on where the question came up. Why: HR-0025.

## The brief

One call per question; independent questions go out in one message. She does not see the chat, so the brief carries:

- The question, as one sentence that has more than one reasonable answer.
- The ticket id, its acceptance criteria and its Scope.
- What the asker already tried or ruled out, with `path:line`.
- The versions in use when a library, runtime or service is involved.
- The area's decision records, when the asker already knows them.

A return without its `Recommendation:` line, or ending in `Incomplete: ran out of turns`, is not an answer: run it again with a narrower question, or treat it as not researched.

## In a session (`/plan`, `/handle`)

The user decides. Send her a decision that turns on facts outside the repo (a library's behaviour, a vendor's recommendation, a standard, a best practice), not one the code or a decision record already settles. Show her block in the [`decisions.md`](decisions.md) format, links kept, then ask.

## On a parked ticket (`/refine <id>` run by a person)

The questions of a loop park are researched, each comparison is shown in the [`decisions.md`](decisions.md) format, and the user picks. Their choices go back to the refiner as `answers`, the description is patched and the ticket returns to `todo`. This also works for a ticket parked with bare questions before research existed. A ticket a person blocked stays theirs.

## In the ticket loop (`/autopilot`, and `/refine` called by it)

A question that would park a ticket is researched first, so the person who answers reads a comparison and not a bare question.

**Not researched**, parked as before: a matter of taste (subjective acceptance), something that needs access (a secret, a console), a gate still red.

**Researched, never decided by the loop:**

- product behaviour: what a user sees or is allowed to do
- a decision record that is needed or would be contradicted
- a backfill or data migration
- a public contract or anything a consumer depends on
- anything on a security surface ([`security.md`](security.md))
- a new paid service, or a dependency with a new licence

**Without `--decide`:** the ticket parks. The `Parked` comment carries her comparison for each question (the marker row in the ticket standard says how).

**With `--decide`:** the loop takes her recommendation for a question only when all of these hold:

1. `Needs a person: no`, and you agree after reading the list above.
2. `Reversible: yes`.
3. `Confidence: high`.
4. The block is complete, with a source for the claim the recommendation rests on.
5. The recommended option stays inside the ticket's Scope.

Every question of the ticket passes: write one `Decided` comment and continue. Any question fails: park the whole ticket with the comparisons, as without the flag.

**Limits:** at most three researched questions for one ticket, and one decide round per ticket. More questions, or a second park after a decide round, parks with what there is.

Every decision the loop made is listed in the run's report and in the PR's Overview, so a person reads each one before it reaches `main`.
