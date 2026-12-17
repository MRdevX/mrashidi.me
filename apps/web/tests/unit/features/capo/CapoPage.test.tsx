import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CapoPage } from "@/features/capo";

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
  });

  it("shows the capo 2.3 release", () => {
    render(<CapoPage />);
    expect(screen.getAllByText(/v2\.3\.0/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/26 skills/)).toBeVisible();
    expect(screen.getByText(/25 decision records/)).toBeVisible();
  });

  it("puts the Capo version badge under the plugin label and keeps in-page CTAs", () => {
    render(<CapoPage />);
    const badge = screen.getByRole("link", { name: /Capo v2\.3\.0 on GitHub/ });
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

    expect(within(changelog).getByRole("heading", { level: 3, name: "v2.3.0" })).toBeVisible();
    expect(within(changelog).getByText("Latest")).toBeVisible();
    expect(within(changelog).getByText("meadow joins the crew to research open decisions.")).toBeVisible();
    expect(
      within(changelog).getByText(/meadow, the investigator, lays out the real options for an open decision/)
    ).toBeVisible();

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
