export const CAPO_SITE_URL = "https://capo.mrashidi.me";
export const CAPO_REPO_URL = "https://github.com/MRdevX/capo";
export const CAPO_DECISIONS_URL = `${CAPO_REPO_URL}/tree/main/docs/decisions`;
export const CAPO_RELEASES_URL = `${CAPO_REPO_URL}/releases`;
export const CAPO_INSTALL_COMMAND = "/plugin install capo --marketplace MRdevX/capo";

export const CAPO_TAGLINE = "Your crew for Claude Code. Gabagool not included.";

export const CAPO_PITCH =
  "House rules and a ticket-to-PR workflow for Claude Code that stops for your call before anything leaves your machine.";

export const CAPO_HERO_PITCH =
  "Give it a ticket. It plans, builds, reviews and opens the PR, and stops for your call before anything leaves your machine.";

export const CAPO_CHANGELOG_URL = `${CAPO_REPO_URL}/blob/main/CHANGELOG.md`;

export const capoChangelog = [
  {
    version: "v3.12.0",
    date: "2026-12-24",
    summary: "bobby joins the crew to keep a repo up to date.",
    notes: [
      "/capo:maintain looks for outdated dependencies, known advisories, secrets in the git history and stale runtime, action and image pins.",
      "It groups what it finds into fixes and waits for your go. Each fix then gets its own draft PR.",
      "bobby, the maintainer, makes one fix at a time and proves it with the changelog, the lockfile diff and the gate. furio reads each diff.",
      "/capo:alerts hands its fixes to bobby too.",
      "Merging, dismissing an alert and rotating a secret stay yours.",
    ],
  },
  {
    version: "v3.11.0",
    date: "2026-12-24",
    summary: "A house rule for where CI runs.",
    notes: [
      "Private repos run their Linux CI jobs on your own machine first, and on GitHub's runners while it is off.",
      "Public repos never use a self-hosted runner, where a pull request from a fork could run its own code.",
    ],
  },
  {
    version: "v3.10.0",
    date: "2026-12-24",
    summary: "Vendor capo once, and Cursor and Codex get it too.",
    notes: [
      "A project that vendors capo shares its skills with Cursor, Codex, colleagues and cloud sessions.",
      "Cursor gets its own copies of the crew, and the read-only reviewers stay read-only there.",
      "Sync turns the plugin off in a vendored project, so no skill loads twice.",
      "sync --vendor takes a project back out of plugin mode.",
    ],
  },
  {
    version: "v3.9.1",
    date: "2026-12-24",
    summary: "Fixes for projects that take their skills from the plugin.",
    notes: ["Shared files link to skills on GitHub, so the links work in a project without its own copy."],
  },
  {
    version: "v3.9.0",
    date: "2026-12-24",
    summary: "Keep the plugin's skills and vendor only the rules.",
    notes: [
      "sync --plugin adds the house rules, hooks and ticket loop to a project and leaves the skills and crew to the plugin.",
      "Those skills update with each release, with no sync. It suits a project only you work in.",
    ],
  },
  {
    version: "v3.8.1",
    date: "2026-12-24",
    summary: "The ticket loop accepts any GitHub login that works.",
    notes: [
      "autopilot checks your login with a real API call, so a token that works in a cloud session is no longer rejected.",
    ],
  },
  {
    version: "v3.8.0",
    date: "2026-12-23",
    summary: "Epic tickets run quick checks when the PR runs the full gate.",
    notes: [
      "When the ticket loop lists required checks, each ticket runs lint, typecheck and the tests of the workspaces it changes.",
      "The epic PR still runs the full gate on every push, and a red check is fixed before the next ticket starts.",
      "Projects without required checks keep the full gate on every ticket.",
    ],
  },
  {
    version: "v3.7.0",
    date: "2026-12-23",
    summary: "An epic gets one draft PR that grows with each ticket.",
    notes: [
      "The first ticket opens the draft PR. Later tickets update a Progress table and add a comment with that ticket's changes.",
      "Review comments are answered between tickets. You still merge the finished PR.",
    ],
  },
  {
    version: "v3.6.1",
    date: "2026-12-23",
    summary: "Reviews list correctness findings and handle force-pushed re-reviews.",
    notes: [
      "The findings table has a Correctness group for plain bugs.",
      "A re-review after a force-push compares only the author's new work.",
      "An earlier Blocker or Should fix that is still open stays in the verdict, with a link to its thread.",
    ],
  },
  {
    version: "v3.6.0",
    date: "2026-12-23",
    summary: "Ticket lessons, reproduce-first debugging, and slimmer self reviews.",
    notes: [
      "When a belief about the project proves wrong, build or debug proposes one test, lint rule, project rule or decision record.",
      "debug starts from one check that fails on the reported symptom, and lists every place with the same mistake.",
      "A review of your own branch no longer loads the steps meant for a teammate's PR.",
    ],
  },
  {
    version: "v3.5.1",
    date: "2026-12-23",
    summary: "verify no longer ships leftover merge-conflict text.",
    notes: [
      "The verify skill's release-health step appears once.",
      "The structure lint fails on leftover conflict markers.",
    ],
  },
  {
    version: "v3.5.0",
    date: "2026-12-23",
    summary: "autopilot proves it can sign and push before it claims a ticket.",
    notes: [
      "The loop makes a throwaway signed commit and a dry-run push before any ticket is claimed.",
      "If signing or pushing breaks mid-run, it waits and retries, and never commits unsigned.",
    ],
  },
  {
    version: "v3.4.1",
    date: "2026-12-20",
    summary: "Fixes from the plugin directory's validator.",
    notes: ["Cleared the credential and icon findings that could be fixed without changing what capo does."],
  },
  {
    version: "v3.4.0",
    date: "2026-12-20",
    summary: "One plugin, ready for the plugin directory.",
    notes: [
      "The directory will get the same plugin as the marketplace, with no lite copy.",
      "The plugin turns on no hooks and acts only when you run a skill.",
      "Lint and CI check the directory's limits on every change.",
    ],
  },
  {
    version: "v3.3.0",
    date: "2026-12-20",
    summary: "A tighter Bash guard and a safer ticket loop.",
    notes: [
      "The Bash guard closes bypasses, such as git options placed before push.",
      "The ticket loop keeps uncommitted work and aborts a merge that fails.",
      "Sync removes only the files it added, so a project's own skills stay.",
      "retro, capo's own upkeep skill, is no longer copied into projects.",
    ],
  },
  {
    version: "v3.2.0",
    date: "2026-12-20",
    summary: "Asks before data leaves over HTTP.",
    notes: [
      "The opt-in outbound gate asks before curl, wget or HTTPie sends data off your machine.",
      "The security scan reports an osv-scanner error as skipped, not as a finding.",
    ],
  },
  {
    version: "v3.1.0",
    date: "2026-12-20",
    summary: "Deny rules for destructive commands.",
    notes: [
      "Sync writes deny rules into a project's Claude settings: force pushes, pushes to main, deploys and live infrastructure changes.",
      "They sit in front of the Bash guard, and each catches forms the other misses.",
    ],
  },
  {
    version: "v3.0.0",
    date: "2026-12-20",
    summary: "No more top-level bin folder.",
    notes: [
      "Breaking for projects that vendor capo: the CLI moved to tools/cli, so an older sync script needs a one-line edit.",
      "The plugin no longer puts a command on your PATH.",
      "Removes the folder that kept claude.ai and Cowork from installing the plugin.",
    ],
  },
  {
    version: "v2.3.2",
    date: "2026-12-20",
    summary: "Faster hooks and a more careful loop.",
    notes: [
      "Project hooks run faster.",
      "The ticket loop leaves branches on forks alone and merges in the repo the PR link names.",
      "The contract check tells apart proto messages with the same name in different packages.",
    ],
  },
  {
    version: "v2.3.1",
    date: "2026-12-18",
    summary: "Merges the way your repo allows.",
    notes: ["The ticket loop uses a merge method the repository allows."],
  },
  {
    version: "v2.3.0",
    date: "2026-12-17",
    summary: "meadow joins the crew to research open decisions.",
    notes: [
      "meadow, the investigator, lays out the real options for an open decision with pros, cons, risk, effort and a link per claim.",
      "/capo:plan and /capo:handle send meadow the decisions that turn on facts outside the repo; you still decide.",
      "The ticket loop researches a question before it parks a ticket, so the park comment carries the comparison.",
      "/capo:autopilot --decide lets the loop take a reversible, high-confidence recommendation inside the ticket's scope.",
    ],
  },
  {
    version: "v2.2.1",
    date: "2026-12-17",
    summary: "Steadier diff facts across machines.",
    notes: ["Diff facts sort the same way on every machine, so reviewers are picked the same everywhere."],
  },
  {
    version: "v2.2.0",
    date: "2026-12-16",
    summary: "Safer agent loops and cleaner contract checks.",
    notes: [
      "Agent-merge can wait for the checks a project requires before it merges.",
      "Closed GitHub issues stay closed when the loop moves a ticket to an open state.",
      "Impact searches only tracked files in a consumer checkout, never env files.",
      "facts-check descriptions say when to use the skill.",
      "Every merge versions and drafts a release through the shared workflows.",
    ],
  },
  {
    version: "v2.1.0",
    date: "2026-12-15",
    summary: "Service maps, six new skills, and one plan across repos.",
    notes: [
      "Service map fact: tools resolve a service to its row first and report what they could not see.",
      "Six skills: facts-check, impact, alerts, migration-check, infra-review, and incident.",
      "harris, melfi, and silvio run on the mid-tier model; reviewers are picked from the diff.",
      "One plan per ticket across repos, producer first.",
      "errors drafts first and files only with an explicit go.",
    ],
  },
  {
    version: "v2.0.0",
    date: "2026-12-11",
    summary: "Plain skill names and job labels everywhere.",
    notes: [
      "Seven skills renamed to the plain word for their job: ticket, plan, debug, review, pr, ci, today.",
      "Every skill and agent description starts with a job label.",
      "Result tables show each agent with its role, and the README groups commands by job.",
    ],
  },
  {
    version: "v1.0.0",
    date: "2026-12-10",
    summary: "First public release.",
    notes: [
      "Installable as a Claude Code plugin from this marketplace.",
      "Ticket-to-PR workflow with house rules, decision records, and an eight-agent crew.",
    ],
  },
] as const;

export const capoRelease = {
  version: capoChangelog[0].version,
  license: "MIT",
} as const;

export const capoCounts = { skills: 27, agents: 10, decisionRecords: 44 } as const;

export const capoStartSteps = [
  {
    when: "Once per repo",
    title: "Set up your repo",
    command: "/capo:onboard",
    body: "capo looks around your repo and writes down how it works: how to run the checks, where tickets live, how PRs should look. After that, it never has to guess.",
  },
  {
    when: "For every ticket",
    title: "Hand it a ticket",
    command: "/capo:handle ABC-123",
    body: "capo takes the ticket from start to finish: understands it, plans, builds, reviews, opens the PR and checks the deploy. It stops three times for your OK: the plan, the finished build, and anything that leaves your machine.",
  },
] as const;

export const capoStartTips = [
  {
    lead: "Stopped halfway?",
    body: "Run the same command again. It picks up where it left off, even in a new session.",
  },
  { lead: "Small ticket?", body: "Add quick at the end for a shorter plan and a faster PR." },
  {
    lead: "Team on Cursor or Codex?",
    body: "Let /capo:onboard vendor capo into the repo, and they get the same skills.",
  },
] as const;

export const capoCrewKinds = [
  { id: "review", label: "Review" },
  { id: "investigate", label: "Investigate" },
  { id: "tickets", label: "Tickets" },
  { id: "build", label: "Build" },
] as const;

export type CapoCrewKind = (typeof capoCrewKinds)[number]["id"];

export const capoCrew = [
  {
    name: "silvio",
    kind: "review",
    role: "Standards review",
    why: "The consigliere, keeper of protocol",
    job: "Checks the diff or plan against the house rules, the decision records and the project's standards.",
    returns: "Findings, each with the rule it breaks",
    calledBy: ["/capo:plan", "/capo:build", "/capo:review"],
  },
  {
    name: "melfi",
    kind: "review",
    role: "Spec review",
    why: "“Is that what you really asked for?”",
    job: "Checks the diff against what the ticket asked: missing requirements and scope creep, each quoted.",
    returns: "Missing, partial or wrong requirements",
    calledBy: ["/capo:build", "/capo:review"],
  },
  {
    name: "furio",
    kind: "review",
    role: "Security review",
    why: "The bodyguard",
    job: "Reads the diff for security defects it introduces or exposes.",
    returns: "Findings that name the attacker, the input, the path and the asset",
    calledBy: ["/capo:build", "/capo:review", "/capo:infra-review", "/capo:maintain", "/capo:alerts"],
  },
  {
    name: "paulie",
    kind: "review",
    role: "Skeptic",
    why: "Trusts nobody",
    job: "Tries to refute every finding before it reaches you.",
    returns: "CONFIRMED, REFUTED or UNPROVEN, with the deciding line",
    calledBy: ["/capo:plan", "/capo:build", "/capo:review", "/capo:debug"],
  },
  {
    name: "harris",
    kind: "investigate",
    role: "Evidence",
    why: "The agent who builds the case",
    job: "Settles one hypothesis with the cheapest evidence: the error tracker, then logs, then code history.",
    returns: "The query, what it showed, and a verdict",
    calledBy: ["/capo:review", "/capo:debug", "/capo:verify"],
  },
  {
    name: "meadow",
    kind: "investigate",
    role: "Investigator",
    why: "Reads up, argues both sides",
    job: "Researches one open decision in the code, the decision records and the official docs, then recommends without deciding.",
    returns: "Options with pros, cons, risk and effort, a recommendation, and a link per claim",
    calledBy: ["/capo:plan", "/capo:handle", "/capo:refine", "/capo:autopilot"],
  },
  {
    name: "hesh",
    kind: "tickets",
    role: "Ticket sizer",
    why: "Sizes up a deal fast",
    job: "Quick check before any work is spent: is the ticket ready, or too big?",
    returns: "Ready or too big, the gaps, and a model tier",
    calledBy: ["/capo:autopilot"],
  },
  {
    name: "artie",
    kind: "tickets",
    role: "Ticket refiner",
    why: "The chef, refines until it's right",
    job: "Rewrites or splits a ticket until it is ready to build.",
    returns: "A rewrite, or a split into ready pieces",
    calledBy: ["/capo:refine", "/capo:autopilot"],
  },
  {
    name: "christopher",
    kind: "build",
    role: "Implementer",
    why: "Does the jobs",
    job: "Implements one ticket in the unattended queue and gets the gate green.",
    returns: "A commit or PR, plus a JSON report",
    calledBy: ["/capo:autopilot"],
  },
  {
    name: "bobby",
    kind: "build",
    role: "Maintainer",
    why: "Looks after things, day in, day out",
    job: "Makes one upgrade or security fix in its own worktree and commits it. It never pushes or merges.",
    returns: "A commit, with the changelog it read, the lockfile diff and the gate result",
    calledBy: ["/capo:maintain", "/capo:alerts"],
  },
] as const satisfies readonly {
  name: string;
  kind: CapoCrewKind;
  role: string;
  why: string;
  job: string;
  returns: string;
  calledBy: readonly string[];
}[];

type CapoAgent = (typeof capoCrew)[number];
export type CapoAgentName = CapoAgent["name"];

export const capoFlowSteps = [
  {
    command: "/capo:ticket",
    short: "Get the facts",
    description:
      "Pulls the ticket, its PRs, and what is actually deployed, so planning starts from the truth. It can also comment on the ticket or file a new one.",
    agents: [],
    exampleRun: [
      "ticket ABC-123: Add export to CSV",
      "1 open PR, 0 merged",
      "production is on v2.14.0",
      "no related errors in the last 7 days",
    ],
  },
  {
    command: "/capo:plan",
    short: "Plan with you",
    description:
      "Reads the code, asks you what is still open, and writes the plan before any code is written. One plan can span several repos, producer first.",
    gate: "You approve the plan.",
    agents: ["meadow", "silvio", "paulie"],
    exampleRun: [
      "meadow: 3 options for the export format, recommends streaming CSV",
      "plan written to docs/plans/ABC-123.md",
      "silvio: the plan follows the house rules",
      "paulie: 2 risky decisions hold up",
      "waiting for your approval",
    ],
  },
  {
    command: "/capo:build",
    short: "Test-first",
    description:
      "Builds the approved plan test-first, runs the project gate until it is green, then sends the reviewers the diff calls for.",
    gate: "You approve the build.",
    agents: ["silvio", "melfi", "furio", "paulie"],
    exampleRun: [
      "12 tests written, 12 passing",
      "gate: green",
      "furio: no security findings",
      "waiting for your approval",
    ],
  },
  {
    command: "/capo:review",
    short: "Four-axis review",
    description:
      "Reviews a change or a teammate's PR on standards, spec, security and contracts, with the reviewers the diff calls for and /capo:impact for contracts, then a skeptic tries to refute every finding.",
    gate: "Nothing is posted on a teammate's PR without your say.",
    agents: ["silvio", "melfi", "furio", "paulie"],
    exampleRun: [
      "5 findings raised",
      "paulie: 3 confirmed, 2 refuted",
      "review drafted, not posted",
      "waiting for your approval",
    ],
  },
  {
    command: "/capo:pr",
    short: "Open the PR",
    description: "Commits, pushes and opens the draft pull request in the house format, then answers reviewers.",
    gate: "You see the exact text first.",
    agents: [],
    exampleRun: [
      "commit: feat(export): add CSV export",
      "PR body drafted in the house format",
      "showing you the exact text",
      "waiting for your approval",
    ],
  },
  {
    command: "/capo:verify",
    short: "Prove it shipped",
    description: "Checks the shipped ticket is live and works, with screenshots as evidence.",
    agents: ["harris"],
    exampleRun: [
      "v2.15.0 is live on production",
      "harris: no new errors since the deploy",
      "2 screenshots attached",
      "verified",
    ],
  },
] as const satisfies readonly {
  command: string;
  short: string;
  description: string;
  gate?: string;
  agents: readonly CapoAgentName[];
  exampleRun: readonly string[];
}[];

export type CapoFlowStep = (typeof capoFlowSteps)[number];

export const capoCommandGroups = [
  {
    job: "Day and queue",
    commands: [
      { command: "/capo:today", description: "Morning digest: your tickets, PRs waiting for you, CI, new errors" },
      {
        command: "/capo:autopilot [epic]",
        description:
          "A loop: works an epic or the ready queue unattended. An epic gets one draft PR that grows with each ticket, and review comments on it are answered between tickets; add --decide to let it take meadow's safe recommendations",
      },
    ],
  },
  {
    job: "Debug",
    commands: [
      { command: "/capo:debug <symptom>", description: "Finds why something is broken, evidence first" },
      { command: "/capo:ci <pr>", description: "Finds why CI is red; add fix to apply the fix" },
      {
        command: "/capo:alerts [repo]",
        description: "Triages open security alerts, grouped by the fix that closes them; add fix for draft PRs",
      },
      { command: "/capo:incident ABC-123", description: "Drafts the incident write-up from the investigation" },
    ],
  },
  {
    job: "Upkeep",
    commands: [
      {
        command: "/capo:maintain [scope]",
        description:
          "A maintenance pass: outdated dependencies, advisories, secrets in the history and stale pins, each fix proven by the gate; add fix for draft PRs",
      },
    ],
  },
  {
    job: "Review",
    commands: [
      {
        command: "/capo:impact [base]",
        description: "Checks whether the diff breaks an app or service that calls this repo",
      },
      {
        command: "/capo:migration-check [base]",
        description: "Reviews the database migrations in a diff for locks and rollout order",
      },
      {
        command: "/capo:infra-review [base] [plan]",
        description: "Reviews a Terraform, Helm, manifest or workflow change before it is applied",
      },
    ],
  },
  {
    job: "Setup",
    commands: [
      {
        command: "/capo:facts-check",
        description: "Finds facts and rules that point at paths or commands that no longer exist",
      },
    ],
  },
] as const;

export const capoTrustPoints = [
  {
    title: "You approve every outward action",
    body: "Push, PR, ticket comment, review post: each waits until you have seen the exact text.",
  },
  {
    title: "Four review axes, one skeptic",
    body: "Standards, spec, security and contracts, and paulie tries to refute every finding before you see it.",
  },
  {
    title: "Rules with reasons",
    body: `${capoCounts.decisionRecords} decision records explain why each house rule exists.`,
  },
  {
    title: "Quiet until you call it",
    body: "The plugin turns on no hooks and puts nothing on your PATH. Vendor capo into a project to add deny rules and a Bash guard against force pushes and deploys.",
  },
] as const;
