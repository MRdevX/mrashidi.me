import { render, screen } from "@tests/utils/test-utils";
import { describe, expect, it, vi } from "vitest";
import { AskCommandOutput } from "@/features/home/terminal/AskCommandOutput";

vi.mock("@/features/ask-mr/terminal", () => ({
  AskMrTerminalAnswer: ({ question }: { question: string }) => <p>Answer for {question}</p>,
}));

describe("AskCommandOutput", () => {
  it("loads the Ask MR answer for the question", async () => {
    render(<AskCommandOutput question="What's his strongest stack?" />);

    expect(await screen.findByText("Answer for What's his strongest stack?")).toBeInTheDocument();
  });
});
