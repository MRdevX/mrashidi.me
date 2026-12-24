import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ContentProvider } from "@/lib/content";
import { fixtureSiteContent } from "@/lib/content/fixtures";

vi.mock("@/features/home/terminal/commandHandlers", () => ({
  handleCommand: vi.fn(async () => {
    throw new Error("boom");
  }),
}));

import { useTerminal } from "@/features/home/terminal/hooks/useTerminal";

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(ContentProvider, { content: fixtureSiteContent, children });

describe("useTerminal handler failures", () => {
  it("replaces the loading line with the error message", async () => {
    const { result } = renderHook(() => useTerminal(), { wrapper });

    await act(async () => {
      await result.current.executeCommand("help");
    });

    await waitFor(() => {
      expect(result.current.commands[0]?.output).toBe("Error executing command. Please try again.");
    });
    expect(result.current.isExecuting).toBe(false);
  });
});
