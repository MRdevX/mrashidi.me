import { render, screen } from "@tests/utils/test-utils";
import { describe, expect, it } from "vitest";
import { HomeHero } from "@/features/home/HomeHero";

describe("HomeHero", () => {
  it("shows the profile name, description, location and social links", () => {
    render(<HomeHero />);

    expect(screen.getByRole("heading", { level: 1, name: "Jane Doe" })).toBeInTheDocument();
    expect(
      screen.getByText("Fixture profile for local development and tests. Backend engineer building APIs and services.")
    ).toBeInTheDocument();
    expect(screen.getByText("Exampleville")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Email" })).toHaveAttribute("href", "mailto:hello@example.com");
    expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute("href", "https://github.com/janedoe");
  });
});
