import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CommandOutput } from "@/features/home/terminal/CommandOutput";

describe("CommandOutput", () => {
  it("types a string result after the command delay", async () => {
    render(
      <CommandOutput
        command={{
          input: "about",
          output: "Hello from the terminal",
          timestamp: new Date("2026-01-15T14:30:45Z"),
        }}
      />
    );

    expect(screen.getByText("about")).toBeInTheDocument();
    expect(await screen.findByText("Hello from the terminal", {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it("shows a spinner while the output is still loading", async () => {
    render(
      <CommandOutput
        command={{
          input: "blog",
          output: "Loading blog posts from API...",
          timestamp: new Date("2026-01-15T14:30:45Z"),
        }}
      />
    );

    expect(await screen.findByText("Processing...")).toBeInTheDocument();
    expect(screen.getByText("Loading blog posts from API...")).toBeInTheDocument();
  });

  it("renders a React element result", async () => {
    render(
      <CommandOutput
        command={{
          input: "help",
          output: <p>Available commands:</p>,
          timestamp: new Date("2026-01-15T14:30:45Z"),
        }}
      />
    );

    expect(await screen.findByText("Available commands:")).toBeInTheDocument();
  });

  it("types long output at the faster speed", async () => {
    const output = "x".repeat(120);
    render(
      <CommandOutput
        command={{
          input: "about",
          output,
          timestamp: new Date("2026-01-15T14:30:45Z"),
        }}
      />
    );

    expect(await screen.findByText(output, {}, { timeout: 4000 })).toBeInTheDocument();
  });
});
