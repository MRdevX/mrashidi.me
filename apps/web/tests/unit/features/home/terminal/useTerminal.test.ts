import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTerminal } from "@/features/home/terminal/hooks/useTerminal";
import { ContentProvider } from "@/lib/content";
import { fixtureSiteContent } from "@/lib/content/fixtures";

vi.mock("@/features/ask-mr/terminal", () => ({
  AskMrTerminalAnswer: ({ question }: { question: string }) => createElement("p", null, `ask-mr: ${question}`),
}));

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(ContentProvider, { content: fixtureSiteContent, children });

describe("useTerminal", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("records an unknown command without a loading delay", async () => {
    const { result } = renderHook(() => useTerminal(), { wrapper });

    await act(async () => {
      await result.current.executeCommand("nope");
    });

    expect(result.current.commands).toHaveLength(1);
    expect(result.current.commands[0]?.output).toBe('Command not found. Type "help" for available commands.');
    expect(result.current.commandHistory).toEqual(["nope"]);
    expect(result.current.isExecuting).toBe(false);
  });

  it("shows a loading line, then the about output", async () => {
    const { result } = renderHook(() => useTerminal(), { wrapper });

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.executeCommand("about");
    });

    expect(result.current.isExecuting).toBe(true);
    expect(result.current.commands[0]?.output).toBe("Loading profile data...");

    await act(async () => {
      await pending;
    });

    expect(result.current.isExecuting).toBe(false);
    expect(typeof result.current.commands[0]?.output).toBe("object");
    expect(result.current.commandHistory).toEqual(["about"]);
  });

  it("clears the command list on clear and does not keep clear in history", async () => {
    const { result } = renderHook(() => useTerminal(), { wrapper });

    await act(async () => {
      await result.current.executeCommand("about");
    });
    await act(async () => {
      await result.current.executeCommand("clear");
    });

    expect(result.current.commands).toEqual([]);
    expect(result.current.commandHistory).toEqual(["about"]);
  });

  it("streams an Ask MR question without the simulated delay", async () => {
    vi.stubEnv("NEXT_PUBLIC_ASK_MR_ENABLED", "true");
    const { result } = renderHook(() => useTerminal(), { wrapper });

    await act(async () => {
      await result.current.executeCommand("ask has he used Kubernetes?");
    });

    expect(result.current.isExecuting).toBe(false);
    expect(result.current.commandHistory).toEqual(["ask has he used Kubernetes?"]);
    expect(typeof result.current.commands[0]?.output).toBe("object");
  });

  it("loads recent blog posts and reports a fetch failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          success: true,
          data: [
            {
              title: "Post 1",
              url: "https://medium.com/@janedoe/post-1",
              publishedAt: "2026-01-07T00:00:00.000Z",
            },
          ],
          meta: { total: 1, page: 1, limit: 5 },
        })
      )
    );

    const { result } = renderHook(() => useTerminal(), { wrapper });
    await act(async () => {
      await result.current.executeCommand("blog");
    });
    expect(typeof result.current.commands[0]?.output).toBe("object");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ success: false }))
    );
    await act(async () => {
      await result.current.executeCommand("blog");
    });
    expect(typeof result.current.commands[1]?.output).toBe("object");
  });

  it("shows the matching loading line for each delayed command", async () => {
    const { result } = renderHook(() => useTerminal(), { wrapper });
    const cases = [
      ["projects", "Fetching project data..."],
      ["experience", "Loading work experience..."],
      ["achievements", "Retrieving achievements..."],
      ["contact", "Loading contact information..."],
      ["view-source", "Processing command..."],
    ] as const;

    for (const [command, loading] of cases) {
      let pending: Promise<void> = Promise.resolve();
      act(() => {
        pending = result.current.executeCommand(command);
      });
      expect(result.current.commands.at(-1)?.output).toBe(loading);
      await act(async () => {
        await pending;
      });
    }
  });

  it("clears the terminal on demand", async () => {
    const { result } = renderHook(() => useTerminal(), { wrapper });
    await act(async () => {
      await result.current.executeCommand("about");
    });

    act(() => {
      result.current.clearTerminal();
    });

    expect(result.current.commands).toEqual([]);
  });
});
