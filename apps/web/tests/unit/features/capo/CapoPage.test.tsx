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

  it("has one h1 and four sections, start here first", () => {
    render(<CapoPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Start here",
      "How a ticket flows",
      "Meet the crew",
      "Why trust it",
    ]);
  });

  it("starts with onboard once per project, then handle for every ticket", () => {
    render(<CapoPage />);
    const start = screen.getByRole("heading", { level: 2, name: "Start here" }).closest("section") as HTMLElement;
    expect(
      within(start)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent)
    ).toEqual(["Once per project/capo:onboard", "Every ticket/capo:handle"]);
    expect(within(start).getByText(/^AGENTS\.md with the Project facts/)).toBeVisible();
  });

  it("explains how to use handle, its phases and its gates", () => {
    render(<CapoPage />);
    const start = screen.getByRole("heading", { level: 2, name: "Start here" }).closest("section") as HTMLElement;
    for (const usage of ["/capo:handle ABC-123", "/capo:handle ABC-123 quick", "/capo:handle ABC-123 review"]) {
      expect(within(start).getByText(`> ${usage}`)).toBeVisible();
    }
    const phases = within(start)
      .getAllByRole("listitem")
      .filter((item) => item.closest("ol"));
    expect(phases).toHaveLength(7);
    expect(within(start).getAllByText(/^gate:/)).toHaveLength(3);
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

  it("shows the capo 2.1 release", () => {
    render(<CapoPage />);
    expect(screen.getByText(/v2\.1\.0/)).toBeVisible();
    expect(screen.getByText(/26 skills/)).toBeVisible();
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
