import { render, screen } from "@tests/utils/test-utils";
import { describe, expect, it } from "vitest";
import { HomeContactSection } from "@/features/home/HomeContactSection";

describe("HomeContactSection", () => {
  it("invites the visitor to the contact page", () => {
    render(<HomeContactSection variants={{}} reducedMotion={false} />);

    expect(screen.getByRole("heading", { name: "Say hello" })).toBeInTheDocument();
    expect(screen.getByText("Fixture contact copy. Write if you'd like to work together.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get In Touch" })).toHaveAttribute("href", "/contact");
  });

  it("still offers the contact link when reduced motion is on", () => {
    render(<HomeContactSection variants={{}} reducedMotion />);

    expect(screen.getByRole("link", { name: "Get In Touch" })).toHaveAttribute("href", "/contact");
  });
});
