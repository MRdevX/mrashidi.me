export const CAPO_REPO_URL = "https://github.com/MRdevX/capo";
export const CAPO_DECISIONS_URL = `${CAPO_REPO_URL}/tree/main/docs/decisions`;
export const CAPO_RELEASES_URL = `${CAPO_REPO_URL}/releases`;
export const CAPO_INSTALL_COMMAND = "/plugin install capo --marketplace MRdevX/capo";

export const CAPO_TAGLINE = "Your crew for Claude Code. Gabagool not included.";

export const CAPO_PITCH =
  "House rules and a ticket-to-PR workflow for Claude Code that stops for your call before anything leaves your machine.";

export const capoRelease = { version: "v1.0.1", license: "MIT", date: "2026-12-10" } as const;

export const capoCounts = [
  { value: 20, label: "Skills" },
  { value: 8, label: "Agents" },
  { value: 17, label: "Decision records" },
] as const;

export const capoFlowSteps = [
  { command: "/capo:fetch", description: "The ticket, its PRs, and what is actually deployed." },
  { command: "/capo:scout", description: "Plans with you before any code is written.", gate: "You approve the plan." },
  { command: "/capo:build", description: "Builds the plan test-first.", gate: "You approve the build." },
  {
    command: "/capo:vet",
    description: "Reviews on four axes and verifies every finding.",
    gate: "No review is posted without your say.",
  },
  {
    command: "/capo:deliver",
    description: "Commit, push, open the PR in the house format.",
    gate: "You see the exact text first.",
  },
  { command: "/capo:verify", description: "Proves the shipped ticket is live and works, with screenshots." },
] as const;

export const capoCommands = [
  { command: "/capo:roundup", description: "Morning digest: your tickets, PRs waiting for you, CI, new errors" },
  { command: "/capo:fetch ABC-123", description: "A ticket, its PRs, and what is actually deployed" },
  { command: "/capo:handle ABC-123", description: "Takes one ticket from start to PR, stopping at each gate" },
  { command: "/capo:scout → /capo:build", description: "Plan before any code, then build it test-first" },
  { command: "/capo:probe <symptom>", description: "Finds why something is broken, evidence first" },
  { command: "/capo:vet <branch or PR>", description: "Reviews on four axes and verifies every finding" },
  { command: "/capo:deliver", description: "Commit, push, open the PR in the house format" },
  { command: "/capo:rescue <pr>", description: "Diagnoses (and on request fixes) a red CI build" },
  { command: "/capo:verify ABC-123", description: "Proves a shipped ticket is live and works, with screenshots" },
  { command: "/capo:autopilot [epic]", description: "Works a queue of tickets unattended, one PR at the end" },
] as const;

export const capoOtherSkills = [
  "grill",
  "tdd",
  "refine",
  "errors",
  "cleanup",
  "omerta • no needless comments",
  "decide • decision records",
  "onboard",
  "retro",
] as const;

export const capoCrew = [
  {
    name: "silvio",
    why: "The consigliere, keeper of protocol",
    job: "Checks the diff against the house rules and decision records.",
  },
  { name: "furio", why: "The bodyguard", job: "Security read of the diff." },
  {
    name: "melfi",
    why: "“Is that what you really asked for?”",
    job: "Checks the diff against what the ticket asked.",
  },
  { name: "paulie", why: "Trusts nobody", job: "Tries to refute every finding before you see it." },
  { name: "harris", why: "The agent who builds the case", job: "Finds the cheapest evidence for one hypothesis." },
  { name: "christopher", why: "Does the jobs", job: "Implements one ticket in the unattended queue." },
  { name: "artie", why: "The chef, refines until it's right", job: "Rewrites or splits a ticket until it is ready." },
  { name: "hesh", why: "Sizes up a deal fast", job: "Quick check: is the ticket ready, or too big." },
] as const;

export const capoProofPoints = [
  "Every outward action (push, PR, ticket comment, review post) waits for explicit approval.",
  "Reviews run four independent axes (standards, spec, security, contracts), and a dedicated skeptic agent tries to refute each finding.",
  "Works with Linear, Jira and GitHub issues; reads Sentry and Cloudflare for errors and deploys.",
  "Trigger evals: each skill fires on the prompts it should and stays quiet on unrelated ones.",
  "Decision records HR-0001 to HR-0017 explain why each rule exists.",
] as const;
