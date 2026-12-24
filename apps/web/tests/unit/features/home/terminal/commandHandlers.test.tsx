import { render, screen } from "@tests/utils/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleCommand } from "@/features/home/terminal/commandHandlers";
import { fixtureSiteContent } from "@/lib/content/fixtures";

describe("handleCommand", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders help, about, experience, skills, projects, achievements, contact and view-source", async () => {
    const cases: Array<{ command: Parameters<typeof handleCommand>[0]; text: string | RegExp }> = [
      { command: "help", text: "Available commands:" },
      { command: "ask", text: /ask <question>/ },
      { command: "about", text: /backend engineer with 8 years/ },
      { command: "experience", text: "Acme Corp" },
      { command: "skills", text: "Programming Languages" },
      { command: "projects", text: "Order Service" },
      { command: "achievements", text: /Cloud Fundamentals/ },
      { command: "contact", text: "hello@example.com" },
      { command: "view-source", text: "This website is open source! 🎉" },
    ];

    for (const { command, text } of cases) {
      const output = await handleCommand(command, fixtureSiteContent);
      const { unmount } = render(<div>{output}</div>);
      expect(screen.getByText(text)).toBeInTheDocument();
      unmount();
    }
  });

  it("lists recent blog posts from the blog API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          success: true,
          data: [
            {
              title: "Caching notes",
              url: "https://medium.com/@janedoe/caching",
              publishedAt: "2026-01-07T00:00:00.000Z",
            },
          ],
          meta: { total: 1, page: 1, limit: 5 },
        })
      )
    );

    render(<div>{await handleCommand("blog", fixtureSiteContent)}</div>);

    expect(screen.getByRole("link", { name: /Caching notes/ })).toHaveAttribute(
      "href",
      "https://medium.com/@janedoe/caching"
    );
    expect(screen.getByRole("link", { name: /mrashidi.me\/blog/ })).toHaveAttribute("href", "/blog");
  });

  it("says there are no recent articles when the feed is empty", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ success: true, data: [], meta: { total: 0, page: 1, limit: 5 } }))
    );

    render(<div>{await handleCommand("blog", fixtureSiteContent)}</div>);

    expect(screen.getByText("No recent articles found. Please visit the blog page directly.")).toBeInTheDocument();
  });

  it("reports a blog fetch failure without throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ success: false }))
    );

    render(<div>{await handleCommand("blog", fixtureSiteContent)}</div>);

    expect(screen.getByText("Failed to load recent articles: Failed to fetch blog posts")).toBeInTheDocument();
  });

  it("returns an empty string for clear", async () => {
    expect(await handleCommand("clear", fixtureSiteContent)).toBe("");
  });

  it("returns an error string when a handler throws", async () => {
    const broken = { ...fixtureSiteContent, about: null } as unknown as typeof fixtureSiteContent;
    expect(await handleCommand("about", broken)).toBe('Error executing command "about". Please try again.');
  });

  it("returns not found when the command has no handler", async () => {
    expect(await handleCommand("nope" as Parameters<typeof handleCommand>[0], fixtureSiteContent)).toBe(
      'Command not found. Type "help" for available commands.'
    );
  });
});
