import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { HomeCapoSection } from "@/features/home/HomeCapoSection";

describe("HomeCapoSection", () => {
  it("links the homepage to the capo subdomain", () => {
    render(<HomeCapoSection variants={{}} />);
    expect(screen.getByRole("heading", { level: 2, name: "capo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Meet the crew" })).toHaveAttribute("href", "https://capo.mrashidi.me");
  });

  it("shows the install command with a copy button", () => {
    render(<HomeCapoSection variants={{}} />);
    expect(screen.getByText("/plugin install capo --marketplace MRdevX/capo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy command" })).toBeInTheDocument();
  });

  it("copies the install command", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<HomeCapoSection variants={{}} />);
    await user.click(screen.getByRole("button", { name: "Copy command" }));
    expect(writeText).toHaveBeenCalledWith("/plugin install capo --marketplace MRdevX/capo");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });
});
