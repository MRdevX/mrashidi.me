import userEvent from "@testing-library/user-event";
import { act, render, screen, waitFor } from "@tests/utils/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Terminal } from "@/features/home/terminal/Terminal";
import { TERMINAL_COMMAND_CLICK_EVENT } from "@/features/home/terminal/terminal.constants";

vi.mock("@/features/ask-mr/terminal", () => ({
  AskMrTerminalAnswer: ({ question }: { question: string }) => <p>ask-mr: {question}</p>,
}));

describe("Terminal", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_ASK_MR_ENABLED", "true");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("welcomes the visitor with starter questions when Ask MR is on", () => {
    render(<Terminal />);

    expect(screen.getByText(/Hi, I'm MR, an AI that knows Jane's work/)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Starter questions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /What's his strongest stack/ })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Type a question or 'help'…")).toBeInTheDocument();
  });

  it("runs help and lists the available commands", async () => {
    const user = userEvent.setup();
    render(<Terminal />);

    await user.type(screen.getByRole("textbox", { name: "Terminal input" }), "help{Enter}");

    expect(await screen.findByText("Available commands:")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "about" })).toBeInTheDocument();
  });

  it("shows a not-found message for an unknown command", async () => {
    const user = userEvent.setup();
    render(<Terminal />);

    await user.type(screen.getByRole("textbox", { name: "Terminal input" }), "nope{Enter}");

    expect(await screen.findByText(/Command not found/, {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it("fills the prompt when a help command is clicked", async () => {
    const user = userEvent.setup();
    render(<Terminal />);

    await user.type(screen.getByRole("textbox", { name: "Terminal input" }), "help{Enter}");
    await user.click(await screen.findByRole("button", { name: "about" }));

    expect(screen.getByRole("textbox", { name: "Terminal input" })).toHaveValue("about");
  });

  it("runs a starter question as an Ask MR answer", async () => {
    const user = userEvent.setup();
    render(<Terminal />);

    await user.click(screen.getByRole("button", { name: /What's his strongest stack/ }));

    expect(await screen.findByText("ask-mr: What's his strongest stack?")).toBeInTheDocument();
  });

  it("walks command history with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<Terminal />);
    const input = screen.getByRole("textbox", { name: "Terminal input" });

    await user.type(input, "about{Enter}");
    await screen.findByText(/backend engineer/);
    await user.type(input, "skills{Enter}");
    await screen.findByText("Programming Languages");

    await user.keyboard("{ArrowUp}");
    expect(input).toHaveValue("skills");
    await user.keyboard("{ArrowUp}");
    expect(input).toHaveValue("about");
    await user.keyboard("{ArrowDown}");
    expect(input).toHaveValue("skills");
  });

  it("clears the history when clear is run", async () => {
    const user = userEvent.setup();
    render(<Terminal />);

    await user.type(screen.getByRole("textbox", { name: "Terminal input" }), "about{Enter}");
    await screen.findByText(/backend engineer/);
    await user.type(screen.getByRole("textbox", { name: "Terminal input" }), "clear{Enter}");

    await waitFor(() => {
      expect(screen.queryByText(/backend engineer/)).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Hi, I'm MR/)).toBeInTheDocument();
  });

  it("runs a command dispatched on the window", async () => {
    render(<Terminal />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent(TERMINAL_COMMAND_CLICK_EVENT, { detail: { command: "contact", run: true } })
      );
    });

    expect(await screen.findByText("hello@example.com")).toBeInTheDocument();
  });
});

describe("Terminal without Ask MR", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_ASK_MR_ENABLED", "false");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows the plain welcome and treats a question as an unknown command", async () => {
    const user = userEvent.setup();
    render(<Terminal />);

    expect(screen.getByText("Welcome! Type 'help' to see available commands.")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Type 'help' for available commands...")).toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: "Terminal input" }), "has he used Kubernetes?{Enter}");
    expect(await screen.findByText(/Command not found/, {}, { timeout: 4000 })).toBeInTheDocument();
  });
});
