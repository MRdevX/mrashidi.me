import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TechStackGrid } from "@/features/home/TechStackGrid";

describe("TechStackGrid", () => {
  it("shows each technology name", () => {
    render(
      <TechStackGrid
        techStack={[
          { name: "TypeScript", iconKey: "typescript" },
          { name: "PostgreSQL", iconKey: "postgresql" },
        ]}
      />
    );

    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByText("PostgreSQL")).toBeInTheDocument();
  });
});
