import { render, screen } from "@tests/utils/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomeContributionSection } from "@/features/home/HomeContributionSection";

describe("HomeContributionSection", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          contributions: [{ date: "2026-01-05", count: 2, level: 1 }],
          total: 2,
        })
      )
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the contribution graph under GitHub Activity", async () => {
    render(<HomeContributionSection variants={{}} />);

    expect(screen.getByRole("heading", { name: "GitHub Activity" })).toBeInTheDocument();
    expect(
      await screen.findByText("2 contributions in the last year", undefined, { timeout: 5000 })
    ).toBeInTheDocument();
  });
});
