import userEvent from "@testing-library/user-event";
import { render, screen } from "@tests/utils/test-utils";
import { describe, expect, it } from "vitest";
import { SkillsSection } from "@/features/about/SkillsSection";

describe("SkillsSection", () => {
  it("hides familiar and experienced skills when Core is selected", async () => {
    const user = userEvent.setup();
    render(<SkillsSection />);

    expect(screen.getAllByText("Node.js").length).toBeGreaterThan(0);
    expect(screen.getByText("Hono")).toBeVisible();
    expect(screen.getByText("Azure")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^Core\s*\d+$/ }));

    expect(screen.getByRole("button", { name: /^Core\s*\d+$/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("Node.js").length).toBeGreaterThan(0);
    expect(screen.queryByText("Hono")).not.toBeInTheDocument();
    expect(screen.queryByText("Azure")).not.toBeInTheDocument();
  });
});
