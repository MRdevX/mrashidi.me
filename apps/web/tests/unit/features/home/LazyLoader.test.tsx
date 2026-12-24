import { render, screen } from "@testing-library/react";
import { type ComponentType, lazy } from "react";
import { describe, expect, it } from "vitest";
import { LazyLoader } from "@/features/home/LazyLoader";

describe("LazyLoader", () => {
  it("shows the loading text until the child is ready, then the child", async () => {
    let resolveChild: (value: { default: ComponentType }) => void = () => undefined;
    const Child = lazy(
      () =>
        new Promise<{ default: ComponentType }>((resolve) => {
          resolveChild = resolve;
        })
    );

    render(
      <LazyLoader loadingText="Loading terminal..." loadingColor="green">
        <Child />
      </LazyLoader>
    );

    expect(screen.getByText("Loading terminal...")).toBeInTheDocument();

    resolveChild({ default: () => <p>Terminal ready</p> });

    expect(await screen.findByText("Terminal ready")).toBeInTheDocument();
    expect(screen.queryByText("Loading terminal...")).not.toBeInTheDocument();
  });
});
