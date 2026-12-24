import { render, screen } from "@tests/utils/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomePage } from "@/features/home";

const contributions = {
  contributions: [
    { date: "2026-01-05", count: 0, level: 0 },
    { date: "2026-01-06", count: 4, level: 2 },
  ],
  total: 4,
};

describe("HomePage", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(contributions))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the hero, capo, terminal, tech stack, activity and contact sections", async () => {
    render(<HomePage />);

    expect(screen.getByRole("heading", { level: 1, name: "Jane Doe" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "capo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Terminal" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tech Stack" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "GitHub Activity" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Say hello" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get In Touch" })).toHaveAttribute("href", "/contact");

    const loaded = { timeout: 5000 };
    expect(await screen.findByRole("application", { name: "Interactive terminal" }, loaded)).toBeInTheDocument();
    expect(await screen.findByText("TypeScript", undefined, loaded)).toBeInTheDocument();
    expect(await screen.findByText("4 contributions in the last year", undefined, loaded)).toBeInTheDocument();
  });
});
