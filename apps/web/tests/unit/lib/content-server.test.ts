import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getEnv: vi.fn(),
}));

vi.mock("@/lib/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/core")>();
  return { ...actual, getEnv: mocks.getEnv };
});

afterEach(() => {
  mocks.getEnv.mockReset();
  vi.resetModules();
  vi.unstubAllGlobals();
});

async function loadContentServer() {
  return import("@/lib/content/server");
}

describe("content server", () => {
  it("serves fixture content outside production when the content API is unset", async () => {
    mocks.getEnv.mockImplementation((key: string) => {
      if (key === "CONTENT_API_URL") {
        return undefined;
      }
      if (key === "VERCEL_ENV") {
        return "preview";
      }
      return undefined;
    });

    const { getBlogPosts, getSiteContent } = await loadContentServer();
    const content = await getSiteContent();
    expect(content.profile.person.name).toBe("Jane Doe");

    const blog = await getBlogPosts(1, 6);
    expect(blog.total).toBe(7);
    expect(blog.posts).toHaveLength(6);
  });

  it("refuses fixture content in production when the content API is unset", async () => {
    mocks.getEnv.mockImplementation((key: string) => {
      if (key === "CONTENT_API_URL") {
        return undefined;
      }
      if (key === "VERCEL_ENV") {
        return "production";
      }
      return undefined;
    });

    const { getSiteContent } = await loadContentServer();
    await expect(getSiteContent()).rejects.toThrow("CONTENT_API_URL is not set");
  });
});
