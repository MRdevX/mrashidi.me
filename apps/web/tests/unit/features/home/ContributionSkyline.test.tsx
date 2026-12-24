import { fireEvent, render, screen } from "@tests/utils/test-utils";
import { describe, expect, it, vi } from "vitest";
import type { ContributionDay } from "@/features/home/contributionCalendar";

const camera = { position: { set: vi.fn() }, lookAt: vi.fn() };
const mesh = {
  setMatrixAt: vi.fn(),
  setColorAt: vi.fn(),
  instanceMatrix: { needsUpdate: false },
  instanceColor: { needsUpdate: false },
  computeBoundingSphere: vi.fn(),
  rotation: { x: 0, y: 0 },
};

vi.mock("@/lib/three/SceneCanvas", () => ({
  SceneCanvas: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className} data-testid="scene-canvas">
      {children}
    </div>
  ),
}));

vi.mock("@react-three/fiber", () => ({
  useThree: (select?: (state: { camera: typeof camera; size: { width: number; height: number } }) => unknown) => {
    const state = { camera, size: { width: 800, height: 260 } };
    return select ? select(state) : state;
  },
  useFrame: (callback: (state: { clock: { elapsedTime: number }; pointer: { x: number; y: number } }) => void) => {
    callback({ clock: { elapsedTime: 1 }, pointer: { x: 0.2, y: -0.1 } });
  },
}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useRef: (initial: unknown) => {
      const ref = actual.useRef(initial);
      if (initial === null) {
        Object.defineProperty(ref, "current", {
          configurable: true,
          get: () => mesh,
          set: () => undefined,
        });
      }
      return ref;
    },
  };
});

import ContributionSkyline from "@/features/home/skyline/ContributionSkyline";

const days: ContributionDay[] = [
  { date: "2026-01-05", count: 0, level: 0 },
  { date: "2026-01-06", count: 4, level: 2 },
];

describe("ContributionSkyline", () => {
  it("labels the 3D year, frames the camera and paints a bar for each day", () => {
    mesh.setMatrixAt.mockClear();
    mesh.setColorAt.mockClear();
    camera.position.set.mockClear();

    render(<ContributionSkyline contributions={days} label="10 GitHub contributions in the last year" />);

    expect(screen.getByRole("img", { name: "10 GitHub contributions in the last year" })).toBeInTheDocument();
    expect(screen.getByTestId("scene-canvas")).toBeInTheDocument();
    expect(camera.position.set).toHaveBeenCalled();
    expect(camera.lookAt).toHaveBeenCalled();
    expect(mesh.setMatrixAt).toHaveBeenCalled();
    expect(mesh.setColorAt).toHaveBeenCalled();
    expect(mesh.instanceMatrix.needsUpdate).toBe(true);
  });

  it("clears the hover tooltip when the pointer leaves a bar", () => {
    const { container } = render(
      <ContributionSkyline contributions={days} label="10 GitHub contributions in the last year" />
    );
    const bars = container.querySelector("instancedmesh");
    expect(bars).toBeTruthy();
    fireEvent.pointerMove(bars as Element, { clientX: 20, clientY: 20 });
    fireEvent.pointerOut(bars as Element);
    expect(screen.queryByText("4 contributions")).not.toBeInTheDocument();
  });
});
