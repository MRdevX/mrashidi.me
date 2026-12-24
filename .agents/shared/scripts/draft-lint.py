#!/usr/bin/env python3
"""Lint an outbound draft against writing.md before the user sees it.

    draft-lint.py draft.md            # Jira comment / ticket (md2adf input)
    draft-lint.py --github body.md    # PR body or single GitHub comment
    draft-lint.py review.json         # GitHub review: body + comments[].body
    draft-lint.py --selftest          # also runs the fixtures in fixtures/drafts

Prints one line per problem and exits 1 if any. Code blocks and inline code are not checked.
"""
import json
import pathlib
import re
import sys

LABELS = ("**Blocker:**", "**Should fix:**", "**Suggestion:**", "**Question:**")  # in rank order
# Reviews only: a hedge means the claim isn't verified, a softener asks permission for a fix.
HEDGES = re.compile(r"\b(probably|my guess|i think|i believe|seems?|likely|might|maybe|perhaps)\b", re.I)
SOFTENERS = re.compile(r"\b(could we|would it make sense|worth checking|something to be aware of|"
                       r"not blocking|non-blocking|thanks|thank you|nice|neat|great)\b", re.I)
MAX_COMMENT_LINES = 8  # prose lines per review comment, code and <details> excluded
PHRASES = [
    "great news", "hope this helps", "let me know if", "feel free to", "happy to help",
    "just ", "simply", "obviously", "clearly", "why didn't you", "you forgot", "you should have",
    "might possibly", "could potentially", "seems to possibly", "thorough investigation", "deep dive",
]
CHECKS = [
    ("em dash", re.compile("\u2014")),
    ("commit SHA", re.compile(r"\b[0-9a-f]{40}\b")),
    ("UUID", re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b", re.I)),
    ("UTC timestamp", re.compile(r"\b\d{4}-\d\d-\d\dT\d\d:\d\d")),
]
URL = re.compile(r"https?://\S+")


def prose(s):
    """Drop fenced code, <details> evidence and inline code: they are allowed to hold anything."""
    s = re.sub(r"```.*?```", "", s, flags=re.S)
    s = re.sub(r"<details>.*?</details>", "", s, flags=re.S)
    return re.sub(r"`[^`\n]+`", "", s)


def lint(text, where, github):
    out, p = [], prose(text)
    for line in p.splitlines():
        s = line.strip()
        lone_link = re.fullmatch(r"<?https?://\S+?>?", s)  # permalink (GitHub) or smart link (Jira)
        bare = URL.sub("", re.sub(r"\]\(https?://[^)]+\)", "](", s))
        if URL.search(s) and not lone_link and URL.search(re.sub(r"\]\(https?://[^)]+\)", "", s)):
            out.append(f"{where}: bare URL, use [text](url): {s[:60]}")
        for name, rx in CHECKS:
            if rx.search(bare):
                out.append(f"{where}: {name}: {s[:60]}")
        if not github and re.search(r"(?<![\w\[])@(?!\[)\w+", bare):
            out.append(f"{where}: bare @mention won't notify; use @[Name](accountId): {s[:60]}")
        low = f" {bare.lower()} "
        out += [f"{where}: phrase '{ph.strip()}': {s[:60]}" for ph in PHRASES if ph in low]
    if github and re.search(r"^\s*> \[!(info|note|success|warning|error|panel|expand)\b", p, re.M):
        out.append(f"{where}: Jira callout in a GitHub draft; use > [!NOTE]/[!WARNING]/[!IMPORTANT]")
    if not github and re.search(r"^\s*> \[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]", p, re.M):
        out.append(f"{where}: GitHub alert in a Jira draft; use lowercase md2adf callouts")
    return out


def tone(text, where, hedges=True):
    out = []
    for line in prose(text).splitlines():
        s = line.strip()
        for rx in (SOFTENERS, HEDGES) if hedges else (SOFTENERS,):
            m = rx.search(s)
            if m:
                out.append(f"{where}: '{m.group(0).lower()}': state it or cut it: {s[:60]}")
    return out


def label(body):
    return next((i for i, l in enumerate(LABELS) if body.lstrip().startswith(l)), None)


def lint_review(review):
    body = review.get("body", "")
    out = lint(body, "body", True) + tone(body, "body")
    extra = [l for l in prose(body).splitlines()[1:]
             if l.strip() and not l.lstrip().startswith(">") and label(l) is None]
    if extra:
        out.append(f"body: {len(extra)} line(s) besides the verdict line, blocker alert and untouched-file points; "
                   f"the inline comments carry the detail: {extra[0].strip()[:60]}")
    comments = review.get("comments", [])
    ranks = []
    for c in comments:
        where, body = f"{c.get('path')}:{c.get('line')}", c.get("body", "")
        out += lint(body, where, True)
        rank = label(body)
        out += tone(body, where, hedges=rank != 3)  # a Question may say what it couldn't settle
        if rank is None:
            out.append(f"{where}: no label; start with one of {', '.join(LABELS)}")
        else:
            ranks.append(rank)
        n = len([l for l in prose(body).splitlines() if l.strip()])
        if n > MAX_COMMENT_LINES:
            out.append(f"{where}: {n} prose lines, budget {MAX_COMMENT_LINES}; cut or move evidence into <details>")
    if sum(c.get("body", "").lstrip().startswith("**Question:**") for c in comments) > 1:
        out.append("review: more than one Question; keep the one that decides something")
    if ranks != sorted(ranks):
        out.append("review: comments out of order; Blocker, then Should fix, then Suggestion, then Question")
    ranks += [label(l) for l in prose(review.get("body", "")).splitlines()[1:]]
    event, blockers, should = review.get("event"), ranks.count(0), ranks.count(1)
    if event == "REQUEST_CHANGES" and not blockers:
        out.append("review: REQUEST_CHANGES with no Blocker (fine only for a paired PR whose partner blocks)")
    if event == "APPROVE" and blockers:
        out.append(f"review: APPROVE with {blockers} Blocker(s)")
    elif event == "APPROVE" and should:
        out.append(f"review: APPROVE with {should} Should fix; COMMENT instead")
    if event == "COMMENT" and blockers:
        out.append(f"review: COMMENT with {blockers} Blocker(s); REQUEST_CHANGES instead")
    if len(comments) > 6:
        out.append(f"review: {len(comments)} comments; re-check each against the never-post list")
    return out


def selftest():
    good = {"event": "REQUEST_CHANGES",
            "body": "Requesting changes: 1 blocker.\n\n> [!IMPORTANT]\n> Failed cleans are lost (`a.ts:3`).",
            "comments": [{"path": "a.ts", "line": 3, "body":
                          "**Blocker:** a failed clean is only logged, so nothing reaches Sentry.\n\n"
                          "```suggestion\nSentry.captureException(error) // just \u2014 anything\n```\n"
                          "https://github.com/o/r/blob/" + "a" * 40 + "/a.ts#L3"}]}
    assert lint_review(good) == [], lint_review(good)
    bad = {"event": "APPROVE", "body": "Great news \u2014 see https://x.io/a/very/long\n\n1. **Errors** (a.ts)", "comments": [
        {"path": "b.ts", "line": 1, "body": "You should simply fix this. > [!info] x"},
        {"path": "b.ts", "line": 2, "body": "**Question:** a, maybe?"},
        {"path": "b.ts", "line": 3, "body": "**Blocker:** this probably crashes. Could we guard it?"},
        {"path": "b.ts", "line": 4, "body": "**Question:** b?"}]}
    msgs = "\n".join(lint_review(bad))
    for want in ["em dash", "bare URL", "'great news'", "'simply'", "no label", "more than one Question",
                 "'probably'", "'could we'", "out of order", "APPROVE with 1 Blocker", "besides the verdict line"]:
        assert want in msgs, (want, msgs)
    assert "'maybe'" not in msgs, msgs  # a Question may hedge
    fix = {"path": "a.ts", "line": 3, "body": "**Should fix:** a failed clean is only logged."}
    assert "APPROVE with 1 Should fix" in "\n".join(lint_review(
        {"event": "APPROVE", "body": "Approving: 1 should-fix.", "comments": [fix]}))
    assert lint_review({"event": "COMMENT", "body": "Commenting: 1 should-fix.", "comments": [fix]}) == []
    still_open = "\n\n**Blocker:** still open: a failed clean is only logged ([thread](https://github.com/o/r/pull/1#discussion_r1))."
    assert lint_review({"event": "REQUEST_CHANGES", "body": "Requesting changes: 1 blocker." + still_open}) == []
    assert "APPROVE with 1 Blocker" in "\n".join(lint_review({"event": "APPROVE", "body": "Approving." + still_open}))
    jira = lint("**Fixed.** Job 123e4567-e89b-12d3-a456-426614174000 at 2026-11-20T09:14\n> [!NOTE]\n"
                "<https://github.com/o/r/pull/1>\n[PR](https://github.com/o/r/pull/1)", "md", False)
    assert [m.split(": ")[1] for m in jira] == ["UUID", "UTC timestamp", "GitHub alert in a Jira draft; use lowercase md2adf callouts"], jira
    blocker = {"path": "a.ts", "line": 3, "body": "**Blocker:** a failed clean is only logged."}
    assert "COMMENT with 1 Blocker" in "\n".join(lint_review(
        {"event": "COMMENT", "body": "Commenting: 1 blocker.", "comments": [blocker]}))
    crowded = [{"path": "a.ts", "line": n, "body": f"**Suggestion:** cut the unused branch {n}."} for n in range(1, 8)]
    assert "7 comments" in "\n".join(lint_review(
        {"event": "COMMENT", "body": "Commenting: 7 suggestions.", "comments": crowded}))
    fixtures()
    cli()
    print("draft-lint selftest ok")


def cli():
    """The command line: one draft path, --github, a review JSON, and a usage error."""
    import subprocess
    import tempfile
    here = str(pathlib.Path(__file__).resolve())
    with tempfile.TemporaryDirectory() as tmp:
        clean = pathlib.Path(tmp) / "ok.md"
        clean.write_text("Looks good.\n", encoding="utf-8")
        got = subprocess.run([sys.executable, here, str(clean)], capture_output=True, text=True)
        assert got.returncode == 0 and "draft-lint: clean" in got.stdout, got
        dirty = pathlib.Path(tmp) / "bad.gh.md"
        dirty.write_text("See https://example.com/very/long\n", encoding="utf-8")
        got = subprocess.run([sys.executable, here, "--github", str(dirty)], capture_output=True, text=True)
        assert got.returncode == 1 and "bare URL" in got.stdout, got
        review = pathlib.Path(tmp) / "review.json"
        review.write_text('{"event": "COMMENT", "body": "Commenting.", "comments": []}', encoding="utf-8")
        got = subprocess.run([sys.executable, here, str(review)], capture_output=True, text=True)
        assert got.returncode == 0 and "draft-lint: clean" in got.stdout, got
        got = subprocess.run([sys.executable, here], capture_output=True, text=True)
        assert got.returncode == 1 and "draft-lint.py" in (got.stderr + got.stdout), got


def fixtures():
    """fixtures/drafts/<name>.{md,gh.md,json} + <name>.expected (one substring per expected flag, empty = clean)."""
    root = pathlib.Path(__file__).resolve().parent / "fixtures" / "drafts"
    for exp in sorted(root.glob("*.expected")):
        src = next(p for p in root.glob(exp.stem + ".*") if p.suffix != ".expected")
        text = src.read_text(encoding="utf-8")
        got = lint_review(json.loads(text)) if src.suffix == ".json" else lint(text, src.name, src.name.endswith(".gh.md"))
        want = [w for w in exp.read_text(encoding="utf-8").splitlines() if w.strip()]
        missing = [w for w in want if not any(w in g for g in got)]
        assert not missing and (want or not got), (src.name, missing, got)


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--selftest"]:
        selftest()
        sys.exit()
    github = "--github" in args
    paths = [a for a in args if a != "--github"]
    if len(paths) != 1:
        sys.exit(__doc__)
    src = open(paths[0], encoding="utf-8").read()
    problems = lint_review(json.loads(src)) if paths[0].endswith(".json") else lint(src, paths[0], github)
    print("\n".join(problems) or "draft-lint: clean")
    sys.exit(1 if problems else 0)
