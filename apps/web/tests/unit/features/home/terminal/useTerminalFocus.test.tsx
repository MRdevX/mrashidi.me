import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTerminalFocus } from "@/features/home/terminal/hooks/useTerminalFocus";

function FocusHarness({ executing }: { executing: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { terminalRef, handleTerminalClick } = useTerminalFocus(executing, inputRef);
  return (
    <div>
      <div
        ref={terminalRef}
        data-testid="terminal-pane"
        role="application"
        aria-label="Interactive terminal"
        onClick={handleTerminalClick}
        onKeyDown={handleTerminalClick}
      >
        pane
      </div>
      <input ref={inputRef} aria-label="Terminal input" />
    </div>
  );
}

describe("useTerminalFocus", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("focuses the input on mount and after a command finishes", () => {
    const { rerender, getByRole } = render(<FocusHarness executing={true} />);
    const input = getByRole("textbox", { name: "Terminal input" });
    expect(input).toHaveFocus();

    input.blur();
    rerender(<FocusHarness executing={false} />);
    expect(input).toHaveFocus();
  });

  it("focuses the input when the terminal is clicked and it is idle", () => {
    const { getByRole, getByTestId, rerender } = render(<FocusHarness executing={false} />);
    const input = getByRole("textbox", { name: "Terminal input" });
    input.blur();

    getByTestId("terminal-pane").click();
    expect(input).toHaveFocus();

    input.blur();
    rerender(<FocusHarness executing={true} />);
    getByTestId("terminal-pane").click();
    expect(input).not.toHaveFocus();
  });

  it("scrolls the terminal pane to the latest output", () => {
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });

    const { getByTestId, rerender } = render(<FocusHarness executing={false} />);
    const pane = getByTestId("terminal-pane");
    Object.defineProperty(pane, "scrollHeight", { configurable: true, value: 480 });
    pane.scrollTop = 0;

    rerender(<FocusHarness executing={true} />);
    expect(pane.scrollTop).toBe(480);
  });
});
