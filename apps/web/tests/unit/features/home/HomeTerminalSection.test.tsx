import { render, screen } from "@tests/utils/test-utils";
import { describe, expect, it } from "vitest";
import { HomeTerminalSection } from "@/features/home/HomeTerminalSection";

describe("HomeTerminalSection", () => {
  it("loads the interactive terminal under the Terminal heading", async () => {
    render(<HomeTerminalSection variants={{}} />);

    expect(screen.getByRole("heading", { name: "Terminal" })).toBeInTheDocument();
    expect(
      await screen.findByRole("application", { name: "Interactive terminal" }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Terminal input" })).toBeInTheDocument();
  });
});
