import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  HelpCommandOutput,
  renderAchievements,
  renderCertificates,
  renderContactInfo,
  renderProjects,
  renderWorkExperience,
  SkillsByLevel,
} from "@/features/home/terminal/commandOutputs";
import { TERMINAL_COMMAND_CLICK_EVENT } from "@/features/home/terminal/terminal.constants";
import { fixtureSiteContent } from "@/lib/content/fixtures";

describe("commandOutputs", () => {
  it("groups skills by level inside each category", () => {
    render(<SkillsByLevel skills={fixtureSiteContent.skills} />);

    expect(screen.getByText("Programming Languages")).toBeInTheDocument();
    expect(screen.getByText(/TypeScript, JavaScript, Python/)).toBeInTheDocument();
    expect(screen.getByText("Go")).toBeInTheDocument();
  });

  it("shows work experience titles, companies and achievements", () => {
    render(<div>{renderWorkExperience(fixtureSiteContent, 1)}</div>);

    expect(screen.getByText("Senior Backend Engineer")).toBeInTheDocument();
    expect(screen.getByText("Acme Corp")).toBeInTheDocument();
    expect(screen.getByText(/Cut p95 checkout latency by 40%/)).toBeInTheDocument();
    expect(screen.queryByText("Globex")).not.toBeInTheDocument();
  });

  it("shows project visibility, type and links", () => {
    render(<div>{renderProjects(fixtureSiteContent)}</div>);

    expect(screen.getByText("Order Service")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /GitHub/ })[0]).toHaveAttribute(
      "href",
      "https://github.com/janedoe/order-service"
    );
    expect(screen.getAllByRole("link", { name: /Live/ })[0]).toHaveAttribute("href", "https://notes.example.com");
    expect(screen.getAllByText("public").length).toBeGreaterThan(0);
    expect(screen.getAllByText("private").length).toBeGreaterThan(0);
  });

  it("shows contact details from the profile", () => {
    render(renderContactInfo(fixtureSiteContent));

    expect(screen.getByRole("link", { name: /hello@example.com/ })).toHaveAttribute("href", "mailto:hello@example.com");
    expect(screen.getByText("English (Native), Spanish (Intermediate (B1))")).toBeInTheDocument();
  });

  it("lists certificates and recent achievements", () => {
    render(
      <div>
        {renderCertificates(fixtureSiteContent)}
        {renderAchievements(fixtureSiteContent)}
      </div>
    );

    expect(screen.getByText(/Cloud Fundamentals/)).toBeInTheDocument();
    expect(screen.getByText(/Cut p95 checkout latency by 40%/)).toBeInTheDocument();
  });

  it("fills the prompt when a help command is clicked", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    window.addEventListener(TERMINAL_COMMAND_CLICK_EVENT, onClick);

    render(<HelpCommandOutput />);
    await user.click(screen.getByRole("button", { name: "skills" }));

    expect(onClick).toHaveBeenCalled();
    const event = onClick.mock.calls[0]?.[0] as CustomEvent<{ command: string }>;
    expect(event.detail.command).toBe("skills");
    window.removeEventListener(TERMINAL_COMMAND_CLICK_EVENT, onClick);
  });
});
