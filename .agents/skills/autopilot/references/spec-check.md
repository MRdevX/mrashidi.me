# The spec check

`melfi` (spec reviewer) compares a finished ticket's diff with the ticket, so the code's author is not the only one who does. Why: HR-0046.

## When

Both modes, after the implementer returns `shipped` and before Land. In workspace mode the ticket's PR is open by then: check it before `--auto-merge` merges it, and also in a run without the flag. Finish does not run it, since every ticket in the branch was checked when it landed.

## What she gets

Write the ticket's description to a scratchpad file, with the ticket's `decisions` under it when the run made any. She does not see the chat, so the dispatch carries:

- the diff command `git diff <base>...HEAD`, and the ticket's worktree to run it in. `<base>` is the epic branch, in workspace mode `origin/main`;
- the commit list, `git log <base>..HEAD --oneline`;
- the path of the ticket file, as the spec. There is no plan file;
- the guides the **Guarantees** Project fact names, when it is set.

## Her findings

Blocking kinds: `missing`, `partial`, `wrong`, `proof gap` and `guarantee gap`.

1. None blocking: on to Land.
2. Blocking: the implementer once more in the same worktree and mode, its packet plus `findings` (her blocking findings, word for word). On `shipped`, `melfi` once more. Any other outcome goes the way it does after Implement.
3. Blocking findings still open: park the ticket (the Hand back step) with her findings in the `Parked` comment, as the ticket standard's marker row says. A finding is not researched.

A ticket gets one such fix round, whatever happens in between. File the `debt` of every return, since the fix round does not repeat the first one's.

A return with no blocking finding that lacks its `Findings:` line, or ends in `Incomplete: ran out of turns`, is not a check: run her once more, and park when the second is no better.

In workspace mode a parked ticket's PR stays open and unmerged; name it in the comment.

## For the person who reviews it

Take both from her last return:

- A `not asked for` finding never blocks and never parks, and the implementer does not get it. Add it to the ticket's `summary.look_closely`.
- Her `Coverage:` lines go into the ticket's `summary` for the epic PR. The PR comment shows only `changes`, `test` and `look_closely`, so add them to `look_closely`, one entry per line: `Acceptance <n>: met | not judged: <where or why>`.

Workspace mode has no epic PR and no `summary`: put both in the run's report.
