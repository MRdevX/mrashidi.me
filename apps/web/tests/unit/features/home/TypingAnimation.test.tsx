import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TypingAnimation } from "@/features/home/TypingAnimation";

function mediaQueryList(
  query: string,
  matches: boolean,
  addEventListener: MediaQueryList["addEventListener"] = vi.fn(),
  removeEventListener: MediaQueryList["removeEventListener"] = vi.fn()
): MediaQueryList {
  return {
    matches,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener,
    removeEventListener,
    dispatchEvent: vi.fn(),
  };
}

function mockMatchMedia(matchesReducedMotion: boolean) {
  return vi
    .spyOn(window, "matchMedia")
    .mockImplementation((query: string) =>
      mediaQueryList(query, matchesReducedMotion && query === "(prefers-reduced-motion: reduce)")
    );
}

describe("TypingAnimation", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns null when strings is empty", () => {
    const { container } = render(<TypingAnimation strings={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("shows only the first string when prefers-reduced-motion is reduce", async () => {
    mockMatchMedia(true);
    render(<TypingAnimation strings={["Static role", "Other"]} />);

    await waitFor(() => {
      expect(document.querySelector('[aria-live="polite"]')).not.toBeInTheDocument();
    });

    expect(screen.getByText("Static role")).toBeInTheDocument();
    expect(screen.queryByText("Other")).not.toBeInTheDocument();
  });

  it("exposes aria-live region and hides animated text from the accessibility tree by default", () => {
    mockMatchMedia(false);
    render(<TypingAnimation strings={["First", "Second"]} />);

    const live = document.querySelector('[aria-live="polite"]');
    expect(live).toHaveAttribute("aria-atomic", "true");
    expect(live).toHaveTextContent("First");

    const hidden = document.querySelector('[aria-hidden="true"]');
    expect(hidden).toBeInTheDocument();
  });

  it("types the first string, pauses, deletes it, then starts the next", async () => {
    mockMatchMedia(false);
    render(<TypingAnimation strings={["Hi", "Yo"]} typeSpeed={10} deleteSpeed={10} pauseAtEnd={20} />);

    await waitFor(() => {
      expect(document.querySelector('[aria-hidden="true"]')).toHaveTextContent("Hi");
    });
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent("Hi");

    await waitFor(() => {
      expect(document.querySelector('[aria-hidden="true"]')?.textContent).toMatch(/Y/);
    });
  });

  it("switches to the static first string when reduced motion turns on", async () => {
    const listeners = new Set<EventListener>();
    let reduced = false;
    vi.spyOn(window, "matchMedia").mockImplementation((query: string) => {
      const list = mediaQueryList(
        query,
        reduced && query === "(prefers-reduced-motion: reduce)",
        (_event: string, listener: EventListenerOrEventListenerObject) => {
          if (typeof listener === "function") {
            listeners.add(listener);
          }
        },
        (_event: string, listener: EventListenerOrEventListenerObject) => {
          if (typeof listener === "function") {
            listeners.delete(listener);
          }
        }
      );
      Object.defineProperty(list, "matches", {
        configurable: true,
        get: () => reduced && query === "(prefers-reduced-motion: reduce)",
      });
      return list;
    });

    render(<TypingAnimation strings={["Static role", "Other"]} />);
    reduced = true;
    act(() => {
      for (const listener of listeners) {
        listener(new Event("change"));
      }
    });

    await waitFor(() => {
      expect(document.querySelector('[aria-live="polite"]')).not.toBeInTheDocument();
    });
    expect(screen.getByText("Static role")).toBeInTheDocument();
  });
});
