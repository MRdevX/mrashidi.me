import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomeCapoSection } from "@/features/home/HomeCapoSection";

describe("HomeCapoSection", () => {
  it("links the homepage to the capo page", () => {
    render(<HomeCapoSection variants={{}} />);
    expect(screen.getByRole("heading", { level: 2, name: "capo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Meet the crew" })).toHaveAttribute("href", "/projects/capo");
  });

  it("shows the install command with a copy button", () => {
    render(<HomeCapoSection variants={{}} />);
    expect(screen.getByText("/plugin install capo --marketplace MRdevX/capo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy command" })).toBeInTheDocument();
  });
});
