import { render, screen } from "@tests/utils/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pathname = vi.hoisted(() => ({ value: "/" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
  useSearchParams: () => ({ get: vi.fn() }),
  usePathname: () => pathname.value,
}));

import Navbar from "@/components/layout/Navbar";

describe("Navbar", () => {
  beforeEach(() => {
    pathname.value = "/";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => Response.json({ version: "0.6.0" }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the site version badge on the main site", async () => {
    render(<Navbar />);
    expect(await screen.findByRole("link", { name: /v0\.6\.0/ })).toHaveAttribute(
      "href",
      expect.stringContaining("github.com")
    );
  });

  it("hides the site version badge on the Capo page", () => {
    pathname.value = "/projects/capo";
    render(<Navbar />);
    expect(screen.queryByRole("link", { name: /View source code on GitHub/ })).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  });
});
