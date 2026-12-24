import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  TerminalBadge,
  TerminalLink,
  TerminalListItem,
  TerminalSection,
} from "@/features/home/terminal/TerminalPrimitives";

describe("TerminalPrimitives", () => {
  it("opens terminal links in a new tab", () => {
    render(<TerminalLink href="https://github.com/janedoe">github.com/janedoe</TerminalLink>);

    const link = screen.getByRole("link", { name: /github.com\/janedoe/ });
    expect(link).toHaveAttribute("href", "https://github.com/janedoe");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByText("(opens in new tab)")).toBeInTheDocument();
  });

  it("renders a titled section, a list item and a visibility badge", () => {
    render(
      <TerminalSection title="Recent Certifications:">
        <ul>
          <TerminalListItem>Cloud Fundamentals</TerminalListItem>
        </ul>
        <TerminalBadge variant="public">public</TerminalBadge>
      </TerminalSection>
    );

    expect(screen.getByText("Recent Certifications:")).toBeInTheDocument();
    expect(screen.getByText(/Cloud Fundamentals/)).toBeInTheDocument();
    expect(screen.getByText("public")).toBeInTheDocument();
  });
});
