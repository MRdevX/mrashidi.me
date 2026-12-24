import { describe, expect, it } from "vitest";
import { aiWelcomeMessage } from "@/features/home/terminal/terminal.constants";

describe("aiWelcomeMessage", () => {
  it("names the person the assistant knows", () => {
    expect(aiWelcomeMessage("Jane")).toBe(
      "Hi, I'm MR, an AI that knows Jane's work. Ask me anything, or type 'help' for commands."
    );
  });
});
