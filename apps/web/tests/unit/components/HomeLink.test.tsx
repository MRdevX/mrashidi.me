import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomeLink } from "@/components/layout/HomeLink";

describe("HomeLink", () => {
  it("links to the site root on the main host", () => {
    render(<HomeLink>Go Home</HomeLink>);
    expect(screen.getByRole("link", { name: "Go Home" })).toHaveAttribute("href", "/");
  });
});
