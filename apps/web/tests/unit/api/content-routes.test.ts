import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.REVALIDATE_SECRET = "revalidate-secret";
  return { revalidateTag: vi.fn(), checkRateLimit: vi.fn() };
});

vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag }));
vi.mock("@/lib/services/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  getClientIdentifier: () => "1.2.3.4",
}));

import { GET as getBlog } from "@/app/api/blog/route";
import { GET as getContributions } from "@/app/api/github/contributions/route";
import { POST as postRevalidate } from "@/app/api/revalidate/route";

const allowed = { success: true, limit: 100, remaining: 99, reset: new Date(Date.now() + 60_000) };

beforeEach(() => {
  mocks.revalidateTag.mockReset();
  mocks.checkRateLimit.mockReset().mockResolvedValue(allowed);
});

describe("GET /api/blog", () => {
  it("returns a page of fixture posts when the content API is unset", async () => {
    const res = await getBlog(new NextRequest("https://mrashidi.me/api/blog?page=2&limit=6"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.meta).toEqual({ total: 7, page: 2, limit: 6 });
    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toBe("Post 1");
  });
});

describe("GET /api/github/contributions", () => {
  it("returns the fixture contribution calendar when the content API is unset", async () => {
    const res = await getContributions(new NextRequest("https://mrashidi.me/api/github/contributions"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.total).toEqual(expect.any(Number));
    expect(Array.isArray(body.contributions)).toBe(true);
  });
});

describe("POST /api/revalidate", () => {
  const post = (authorization?: string) =>
    postRevalidate(
      new NextRequest("https://mrashidi.me/api/revalidate", {
        method: "POST",
        headers: authorization ? { authorization } : undefined,
      })
    );

  it("refuses a missing or wrong bearer token", async () => {
    expect((await post()).status).toBe(401);
    expect((await post("Bearer wrong")).status).toBe(401);
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });

  it("revalidates the content tag with the shared secret", async () => {
    const res = await post("Bearer revalidate-secret");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revalidated: "content" });
    expect(mocks.revalidateTag).toHaveBeenCalledWith("content", "max");
  });
});
