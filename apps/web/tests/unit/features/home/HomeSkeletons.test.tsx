import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ContributionGraphSkeleton } from "@/features/home/ContributionGraphSkeleton";
import { TechStackGridSkeleton } from "@/features/home/TechStackGridSkeleton";
import { TerminalSkeleton } from "@/features/home/TerminalSkeleton";

describe("home loading placeholders", () => {
  it("shows a terminal window with a Loading label", () => {
    render(<TerminalSkeleton />);
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(screen.getAllByText("$")).toHaveLength(3);
  });

  it("shows eight placeholder tiles for the tech stack", () => {
    const { container } = render(<TechStackGridSkeleton />);
    expect(container.querySelectorAll(".grid > div")).toHaveLength(8);
  });

  it("shows a single block placeholder for the contribution graph", () => {
    const { container } = render(<ContributionGraphSkeleton />);
    expect(container.querySelector(".content-section")).toBeTruthy();
  });
});
