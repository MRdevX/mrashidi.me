# Keeping a lesson

Used at the end of `/build` and `/debug`. Most tickets leave no lesson, and then nothing is written or said.

**When there is one:** verified work showed that something believed about this project was wrong: a first cause or approach that failed, a document that misled, a defect a review caught. A preference, a naming change or work that went as planned is not a lesson.

**The bar:** would someone starting from the current code, tests and rules still be likely to make the same mistake? If not, the change already holds the lesson.

Take the first form that can hold it:

1. **A test or lint rule**, in tooling the project already runs. Keep it only after seeing it fail on the mistake and pass on the fix. The bug's own regression test often is this form already.
2. **A rule**: one condition and its reason in the project's `.claude/rules/<area>.md`, with `paths` that match the code it is about, so it loads when that code is touched and `silvio` checks diffs against it. Where the repo can't carry it, the untracked `CLAUDE.local.md` of the main checkout, since a worktree's copy goes when the worktree does. Extend or correct an existing rule before adding one.
3. **A decision record** (`/decide`), only when the lesson is why a choice was made and its bar is met.

Propose one lesson per ticket at most, as one line in **Your call**: the belief that was wrong, the form, the file and the exact wording. Write it after the user says yes: in the diff of the change that taught it (the one addition the plan need not name), or on its own branch when there is no change. A lesson about capo itself is `/retro`'s.
