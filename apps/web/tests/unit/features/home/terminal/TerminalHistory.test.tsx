import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TerminalHistory } from "@/features/home/terminal/TerminalHistory";

describe("TerminalHistory", () => {
  it("renders nothing when there are no commands", () => {
    const { container } = render(<TerminalHistory commands={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows each command that has been run", () => {
    render(
      <TerminalHistory
        commands={[
          { input: "help", output: "Available commands:", timestamp: new Date("2026-01-15T14:30:45Z") },
          { input: "about", output: "Profile", timestamp: new Date("2026-01-15T14:31:00Z") },
        ]}
      />
    );

    expect(screen.getByText("help")).toBeInTheDocument();
    expect(screen.getByText("about")).toBeInTheDocument();
  });
});
