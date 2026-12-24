import userEvent from "@testing-library/user-event";
import { fireEvent, render, screen } from "@tests/utils/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const render3d = vi.hoisted(() => ({ enabled: false }));

vi.mock("@/lib/three/useRender3D", () => ({
  useRender3D: () => render3d.enabled,
}));

vi.mock("@/features/home/skyline/ContributionSkyline", () => ({
  default: ({ label }: { label: string }) => <div role="img" aria-label={label} data-testid="skyline" />,
}));

import { ContributionGraph } from "@/features/home/ContributionGraph";

const payload = {
  contributions: [
    { date: "2026-01-05", count: 0, level: 0 },
    { date: "2026-01-06", count: 1, level: 1 },
    { date: "2026-01-07", count: 9, level: 4 },
  ],
  total: 10,
};

function stubSvgPointer() {
  Object.defineProperty(SVGSVGElement.prototype, "getScreenCTM", {
    configurable: true,
    value: () => ({ inverse: () => ({}) }),
  });
  Object.defineProperty(SVGSVGElement.prototype, "createSVGPoint", {
    configurable: true,
    value: () => ({
      x: 0,
      y: 0,
      matrixTransform() {
        return { x: this.x, y: this.y };
      },
    }),
  });
}

describe("ContributionGraph", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    render3d.enabled = false;
    vi.stubGlobal("fetch", fetchMock);
    stubSvgPointer();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows a loading skeleton until the contributions arrive", async () => {
    const pending: Array<(value: Response) => void> = [];
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          pending.push(resolve);
        })
    );

    render(<ContributionGraph />);
    expect(document.querySelector("svg.animate-pulse")).toBeTruthy();

    for (const resolve of pending) {
      resolve(Response.json(payload));
    }
    expect(await screen.findByText("10 contributions in the last year")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "10 GitHub contributions in the last year" })).toBeInTheDocument();
  });

  it("explains when contribution data cannot be loaded", async () => {
    fetchMock.mockImplementation(async () => new Response("nope", { status: 503 }));

    render(<ContributionGraph />);

    expect(await screen.findByText("Unable to load contribution data.")).toBeInTheDocument();
  });

  it("shows a tooltip for the day under the pointer", async () => {
    fetchMock.mockImplementation(async () => Response.json(payload));
    render(<ContributionGraph />);

    const graph = await screen.findByRole("img", { name: "10 GitHub contributions in the last year" });
    fireEvent.mouseMove(graph, { clientX: 5, clientY: 32 });

    expect(await screen.findByText("1 contribution")).toBeInTheDocument();
    expect(screen.getByText("Jan 6, 2026")).toBeInTheDocument();

    fireEvent.mouseLeave(graph);
    expect(screen.queryByText("1 contribution")).not.toBeInTheDocument();
  });

  it("does not show a tooltip when the SVG has no screen transform", async () => {
    fetchMock.mockImplementation(async () => Response.json(payload));
    Object.defineProperty(SVGSVGElement.prototype, "getScreenCTM", {
      configurable: true,
      value: () => null,
    });
    render(<ContributionGraph />);

    const graph = await screen.findByRole("img", { name: "10 GitHub contributions in the last year" });
    fireEvent.mouseMove(graph, { clientX: 5, clientY: 32 });
    expect(screen.queryByText("1 contribution")).not.toBeInTheDocument();
  });

  it("switches to the 3D skyline when the device can render it", async () => {
    const user = userEvent.setup();
    render3d.enabled = true;
    fetchMock.mockImplementation(async () => Response.json(payload));

    render(<ContributionGraph />);
    expect(await screen.findByText("10 contributions in the last year")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "3d" }));
    expect(screen.getByRole("button", { name: "3d" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("skyline")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "2d" }));
    expect(screen.getByRole("img", { name: "10 GitHub contributions in the last year" })).toBeInTheDocument();
  });
});
