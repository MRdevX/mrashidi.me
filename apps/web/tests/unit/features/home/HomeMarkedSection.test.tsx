import { render, screen } from "@tests/utils/test-utils";
import { describe, expect, it } from "vitest";
import { HomeMarkedSection } from "@/features/home/HomeMarkedSection";

describe("HomeMarkedSection", () => {
  it("shows the section title and its children", () => {
    render(
      <HomeMarkedSection variants={{}} iconName="Terminal" title="Terminal">
        <p>Prompt ready</p>
      </HomeMarkedSection>
    );

    expect(screen.getByRole("heading", { name: "Terminal" })).toBeInTheDocument();
    expect(screen.getByText("Prompt ready")).toBeInTheDocument();
  });
});
