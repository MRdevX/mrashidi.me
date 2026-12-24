import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "#app";
import { createDb } from "#db/index.ts";
import { snapshots } from "#db/schema.ts";
import { writeSnapshot } from "#db/snapshots.ts";
import { createWorkersAiModel } from "#modules/ask-mr/index.ts";
import type { Mailer } from "#modules/mail/index.ts";

const adapters = {
  askMrModel: () => () => undefined as never,
  mailer: (): Mailer => ({ send: async () => {} }),
};

async function get(path: string) {
  const app = createApp(adapters);
  const ctx = createExecutionContext();
  const res = await app.request(path, { headers: { Authorization: "Bearer test-token" } }, env, ctx);
  const body = await res.json();
  await waitOnExecutionContext(ctx);
  return { res, body };
}

describe("app composition", () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await createDb(env.DB).delete(snapshots);
  });

  it("loads GitHub contributions on the first request through the live profile URL", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        expect(String(input)).toBe("https://api.github.com/graphql");
        return Response.json({
          data: {
            user: {
              contributionsCollection: {
                restrictedContributionsCount: 0,
                contributionCalendar: {
                  totalContributions: 2,
                  weeks: [
                    {
                      contributionDays: [
                        { date: "2026-03-04", contributionCount: 2, contributionLevel: "FIRST_QUARTILE" },
                      ],
                    },
                  ],
                },
              },
            },
          },
        });
      })
    );

    const { res, body } = await get("/v1/github/contributions");

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ total: 2, contributions: [{ date: "2026-03-04", count: 2, level: 1 }] });
  });

  it("refreshes stale GitHub contributions in the background", async () => {
    await writeSnapshot(
      createDb(env.DB),
      "github.contributions",
      { contributions: [{ date: "2026-03-01", count: 1, level: 1 }], total: 1 },
      new Date(0)
    );
    const fetcher = vi.fn(async () =>
      Response.json({
        data: {
          user: {
            contributionsCollection: {
              restrictedContributionsCount: 0,
              contributionCalendar: {
                totalContributions: 4,
                weeks: [
                  {
                    contributionDays: [
                      { date: "2026-03-04", contributionCount: 4, contributionLevel: "SECOND_QUARTILE" },
                    ],
                  },
                ],
              },
            },
          },
        },
      })
    );
    vi.stubGlobal("fetch", fetcher);

    const { body } = await get("/v1/github/contributions");

    expect(body).toMatchObject({ total: 1 });
    expect(fetcher).toHaveBeenCalled();
  });

  it("loads Medium posts on the first request through the live profile URL", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        expect(String(input)).toBe("https://medium.com/feed/@janedoe");
        return new Response(`<?xml version="1.0"?><rss><channel>
          <item><title>Queues</title><link>https://medium.com/@janedoe/queues</link>
          <pubDate>Mon, 02 Mar 2026 10:00:00 GMT</pubDate>
          <description>Body</description></item>
        </channel></rss>`);
      })
    );

    const { res, body } = await get("/v1/blog/posts");

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ total: 1, posts: [{ title: "Queues" }] });
  });

  it("hides unexpected failures behind a generic 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const app = createApp({
      askMrModel: () => () => undefined as never,
      mailer: () => ({
        send: async () => {
          throw new Error("disk on fire");
        },
      }),
    });
    const ctx = createExecutionContext();
    const res = await app.request(
      "/v1/mail/contact",
      {
        method: "POST",
        headers: { Authorization: "Bearer test-token", "content-type": "application/json" },
        body: JSON.stringify({
          name: "Jane Doe",
          email: "visitor@example.com",
          subject: "Hello",
          message: "I would like to talk about a project.",
        }),
      },
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Internal server error" });
  });

  it("builds a Workers AI model for a conversation without calling the network", () => {
    const model = createWorkersAiModel(env.AI)("6f1c1f9e-8f39-4d61-9a6e-3b8f0f6c2d11");
    expect(model.modelId).toBe("@cf/zai-org/glm-4.7-flash");
  });
});
