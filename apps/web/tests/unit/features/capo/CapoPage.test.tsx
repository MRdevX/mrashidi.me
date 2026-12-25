import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CapoPage } from "@/features/capo";
import { capoCounts, capoCrew } from "@/features/capo/capo.content";

const stepPanel = () => document.getElementById("capo-step-panel") as HTMLElement;
const agentPanel = () => document.getElementById("capo-agent-panel") as HTMLElement;

describe("CapoPage", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("has one h1 and five sections, start here first", () => {
    render(<CapoPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Start here",
      "How a ticket flows",
      "Meet the crew",
      "Why trust it",
      "What's new",
    ]);
  });

  it("starts with two steps: onboard once per repo, then handle for every ticket", () => {
    render(<CapoPage />);
    const start = screen.getByRole("heading", { level: 2, name: "Start here" }).closest("section") as HTMLElement;
    const steps = within(start)
      .getAllByRole("listitem")
      .filter((item) => item.closest("ol"));
    expect(steps).toHaveLength(2);
    expect(within(steps[0]).getByRole("heading", { level: 3, name: "Set up your repo" })).toBeVisible();
    expect(within(steps[0]).getByText("> /capo:onboard")).toBeVisible();
    expect(within(steps[1]).getByRole("heading", { level: 3, name: "Hand it a ticket" })).toBeVisible();
    expect(within(steps[1]).getByText("> /capo:handle ABC-123")).toBeVisible();
    expect(within(start).getByText("Stopped halfway?")).toBeVisible();
    expect(within(start).getByText("Team on Cursor or Codex?")).toBeVisible();
  });

  it("shows the picked step with its gate and agents", async () => {
    const user = userEvent.setup();
    render(<CapoPage />);
    await user.click(screen.getByRole("button", { name: /^04/ }));
    expect(within(stepPanel()).getByRole("heading", { name: "/capo:review" })).toBeInTheDocument();
    expect(within(stepPanel()).getByText("Nothing is posted on a teammate's PR without your say.")).toBeInTheDocument();
    expect(
      within(stepPanel())
        .getAllByRole("button")
        .map((button) => button.textContent)
    ).toEqual(["silvio →", "melfi →", "furio →", "paulie →"]);
  });

  it("opens an agent from a step, and a step from an agent", async () => {
    const user = userEvent.setup();
    render(<CapoPage />);
    await user.click(screen.getByRole("button", { name: /^06/ }));
    await user.click(within(stepPanel()).getByRole("button", { name: "harris →" }));
    expect(within(agentPanel()).getByRole("heading", { name: "harris" })).toBeInTheDocument();

    await user.click(within(agentPanel()).getByRole("button", { name: "/capo:verify" }));
    expect(within(stepPanel()).getByRole("heading", { name: "/capo:verify" })).toBeInTheDocument();
    expect(within(agentPanel()).getByText("/capo:debug").tagName).toBe("SPAN");
  });

  it("sends the plan's open decisions to meadow", async () => {
    const user = userEvent.setup();
    render(<CapoPage />);
    await user.click(screen.getByRole("button", { name: /^02/ }));
    await user.click(within(stepPanel()).getByRole("button", { name: "meadow →" }));
    expect(within(agentPanel()).getByRole("heading", { name: "meadow" })).toBeInTheDocument();
    expect(within(agentPanel()).getByText(/Researches one open decision/)).toBeInTheDocument();
  });

  it("filters the crew and keeps the gabagool seat to the full roster", async () => {
    const user = userEvent.setup();
    render(<CapoPage />);
    const crew = screen.getByRole("heading", { name: "Meet the crew" }).closest("section") as HTMLElement;
    expect(within(crew).getByText("gabagool")).toBeInTheDocument();
    expect(within(crew).getByRole("button", { name: /^harris/ })).toBeInTheDocument();

    await user.click(within(crew).getByRole("button", { name: "Review" }));
    expect(within(crew).queryByText("gabagool")).not.toBeInTheDocument();
    expect(within(crew).queryByRole("button", { name: /^harris/ })).not.toBeInTheDocument();
    for (const name of ["silvio", "melfi", "furio", "paulie"]) {
      expect(within(crew).getByRole("button", { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    }
  });

  it("plays the flow one step at a time", async () => {
    vi.useFakeTimers();
    render(<CapoPage />);
    act(() => screen.getByRole("button", { name: "Play the flow" }).click());
    expect(within(stepPanel()).getByRole("heading", { name: "/capo:ticket" })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(2400));
    expect(within(stepPanel()).getByRole("heading", { name: "/capo:plan" })).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: "Pause" }).click());
    act(() => vi.advanceTimersByTime(4800));
    expect(within(stepPanel()).getByRole("heading", { name: "/capo:plan" })).toBeInTheDocument();
  });

  it("shows the other commands grouped by job without a click, autopilot as a loop", () => {
    render(<CapoPage />);
    const groups = {
      "Day and queue": ["/capo:today", "/capo:autopilot [epic]"],
      Debug: ["/capo:debug <symptom>", "/capo:ci <pr>", "/capo:alerts [repo]", "/capo:incident ABC-123"],
      Upkeep: ["/capo:maintain [scope]"],
      Review: ["/capo:impact [base]", "/capo:migration-check [base]", "/capo:infra-review [base] [plan]"],
      Setup: ["/capo:facts-check"],
    };
    for (const [job, commands] of Object.entries(groups)) {
      const group = screen.getByRole("heading", { level: 3, name: job }).parentElement as HTMLElement;
      for (const command of commands) {
        expect(within(group).getByText(command)).toBeVisible();
      }
    }
    expect(screen.getByText(/^A loop:/)).toBeVisible();
    expect(screen.getByText(/one draft PR that grows with each ticket/)).toBeVisible();
  });

  it("shows the capo 3.12 release", () => {
    render(<CapoPage />);
    expect(screen.getAllByText(/v3\.12\.0/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(new RegExp(`${capoCounts.skills} skills`))).toBeVisible();
    expect(screen.getByText(new RegExp(`${capoCounts.decisionRecords} decision records`))).toBeVisible();
  });

  it("names the same crew size in the roster intro as the hero count", () => {
    render(<CapoPage />);
    expect(capoCrew).toHaveLength(capoCounts.agents);
    expect(screen.getByText(new RegExp(`${capoCounts.agents} agents, one job each`))).toBeVisible();
  });

  it("says the plugin does nothing until a skill is called", () => {
    render(<CapoPage />);
    expect(screen.getByRole("heading", { level: 3, name: "Quiet until you call it" })).toBeVisible();
    expect(screen.getByText(/turns on no hooks and puts nothing on your PATH/)).toBeVisible();
  });

  it("puts the Capo version badge under the plugin label and keeps in-page CTAs", () => {
    render(<CapoPage />);
    const badge = screen.getByRole("link", { name: /Capo v3\.12\.0 on GitHub/ });
    expect(badge).toHaveAttribute("href", "https://github.com/MRdevX/capo");
    expect(badge.closest("div")).toHaveTextContent(/claude code plugin/i);
    expect(screen.getByRole("link", { name: "Start here" })).toHaveAttribute("href", "#start");
    expect(screen.getByRole("link", { name: "Meet the crew" })).toHaveAttribute("href", "#crew");
    expect(screen.queryByRole("link", { name: /View on GitHub/i })).not.toBeInTheDocument();
  });

  it("shows what's new for the latest release and opens an earlier version", async () => {
    const user = userEvent.setup();
    render(<CapoPage />);
    const changelog = screen.getByRole("heading", { level: 2, name: "What's new" }).closest("section") as HTMLElement;

    expect(within(changelog).getByRole("heading", { level: 3, name: "v3.12.0" })).toBeVisible();
    expect(within(changelog).getByText("Latest")).toBeVisible();
    expect(within(changelog).getByText("bobby joins the crew to keep a repo up to date.")).toBeVisible();
    expect(within(changelog).getByText(/hands its fixes to bobby too/)).toBeVisible();

    await user.click(within(changelog).getByRole("button", { name: "v3.7.0" }));
    expect(within(changelog).getByRole("heading", { level: 3, name: "v3.7.0" })).toBeVisible();
    expect(within(changelog).queryByText("Latest")).not.toBeInTheDocument();
    expect(within(changelog).getByText("An epic gets one draft PR that grows with each ticket.")).toBeVisible();

    await user.click(within(changelog).getByRole("button", { name: "v2.0.0" }));
    expect(within(changelog).getByRole("heading", { level: 3, name: "v2.0.0" })).toBeVisible();
    expect(within(changelog).queryByText("Latest")).not.toBeInTheDocument();
    expect(within(changelog).getByText("Plain skill names and job labels everywhere.")).toBeVisible();
    expect(within(changelog).getByText(/Seven skills renamed/)).toBeVisible();
  });

  it("copies the install command", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<CapoPage />);
    await user.click(screen.getByRole("button", { name: "Copy command" }));
    expect(writeText).toHaveBeenCalledWith("/plugin install capo --marketplace MRdevX/capo");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });
});
