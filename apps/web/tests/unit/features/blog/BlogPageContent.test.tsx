import userEvent from "@testing-library/user-event";
import { render, screen } from "@tests/utils/test-utils";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlogPageContent } from "@/features/blog/BlogPageContent";

const pageOf = (page: number) => ({
  success: true,
  data: [
    {
      title: `Post ${page}`,
      url: `https://medium.com/@janedoe/post-${page}`,
      publishedAt: "2026-01-07T00:00:00.000Z",
      excerpt: `Notes from page ${page}.`,
    },
  ],
  meta: { total: 7, page, limit: 6 },
});

const fetchMock = vi.fn();

function renderBlog() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <BlogPageContent />
    </SWRConfig>
  );
}

describe("BlogPageContent", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the first page and loads the next page on demand", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (input: RequestInfo) => {
      const page = new URL(String(input), "https://mrashidi.me").searchParams.get("page") ?? "1";
      return Response.json(pageOf(Number(page)));
    });

    renderBlog();

    expect(await screen.findByRole("heading", { name: "Post 1" })).toBeVisible();
    expect(screen.getByText("Page 1 of 2")).toBeVisible();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(await screen.findByRole("heading", { name: "Post 2" })).toBeVisible();
    expect(screen.getByText("Page 2 of 2")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledWith("/api/blog?page=2&limit=6");
  });

  it("offers a retry when the blog feed fails", async () => {
    const user = userEvent.setup();
    let fail = true;
    fetchMock.mockImplementation(async () => (fail ? Response.json({ success: false }) : Response.json(pageOf(1))));

    renderBlog();

    expect(await screen.findByText("Failed to fetch blog posts. Please try again later.")).toBeVisible();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try Again" }));
    expect(await screen.findByRole("heading", { name: "Post 1" })).toBeVisible();
  });
});
