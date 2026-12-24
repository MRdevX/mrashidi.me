import { render, screen } from "@tests/utils/test-utils";
import { describe, expect, it } from "vitest";
import { HomeTechStackSection } from "@/features/home/HomeTechStackSection";

describe("HomeTechStackSection", () => {
  it("lists the given tech stack under the Tech Stack heading", async () => {
    render(
      <HomeTechStackSection
        variants={{}}
        techStack={[
          { name: "TypeScript", iconKey: "typescript" },
          { name: "Docker", iconKey: "docker" },
        ]}
      />
    );

    expect(screen.getByRole("heading", { name: "Tech Stack" })).toBeInTheDocument();
    expect(await screen.findByText("TypeScript", undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText("Docker")).toBeInTheDocument();
  });
});
