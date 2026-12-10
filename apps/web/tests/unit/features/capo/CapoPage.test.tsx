import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CapoPage } from "@/features/capo";

describe("CapoPage", () => {
  it("has one h1 and the four sections", () => {
    render(<CapoPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "How a ticket flows",
      "The ten commands",
      "The crew",
      "Why trust it",
    ]);
  });

  it("lists ten commands and eight crew members", () => {
    render(<CapoPage />);
    expect(within(screen.getByRole("table")).getAllByRole("rowheader")).toHaveLength(10);
    const crew = screen.getByRole("heading", { name: "The crew" }).closest("section") as HTMLElement;
    expect(within(crew).getAllByRole("heading", { level: 3 })).toHaveLength(8);
  });

  it("copies the install command", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<CapoPage />);
    await user.click(screen.getByRole("button", { name: "Copy command" }));
    expect(writeText).toHaveBeenCalledWith("/plugin install capo --marketplace MRdevX/capo");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });
});
