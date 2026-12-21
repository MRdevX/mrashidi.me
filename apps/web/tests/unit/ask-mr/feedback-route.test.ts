import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  logFeedback: vi.fn(),
}));

vi.mock("@/lib/services/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  getClientIdentifier: () => "1.2.3.4",
}));
vi.mock("@/features/ask-mr/server/logging", () => ({ logFeedback: mocks.logFeedback }));

import { POST } from "@/app/api/chat/feedback/route";

const conversationId = "6f1c1f9e-8f39-4d61-9a6e-3b8f0f6c2d11";
const allowed = { success: true, limit: 20, remaining: 19, reset: new Date(Date.now() + 60_000) };

const request = (body: unknown) =>
  new Request("https://mrashidi.me/api/chat/feedback", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("POST /api/chat/feedback", () => {
  beforeEach(() => {
    mocks.checkRateLimit.mockReset().mockResolvedValue(allowed);
    mocks.logFeedback.mockReset().mockResolvedValue(undefined);
  });

  it("records a thumbs rating", async () => {
    const res = await POST(request({ conversationId, messageId: "a1", rating: "up" }));

    expect(res.status).toBe(204);
    expect(mocks.logFeedback).toHaveBeenCalledWith(conversationId, "a1", "up");
  });

  it("rejects a body that is not a conversation rating", async () => {
    const res = await POST(request({ conversationId: "nope", messageId: "a1", rating: "up" }));

    expect(res.status).toBe(400);
    expect(mocks.logFeedback).not.toHaveBeenCalled();
  });

  it("does not record feedback when the visitor is rate limited", async () => {
    mocks.checkRateLimit.mockResolvedValue({ ...allowed, success: false, remaining: 0 });

    const res = await POST(request({ conversationId, messageId: "a1", rating: "down" }));

    expect(res.status).toBe(429);
    expect(mocks.logFeedback).not.toHaveBeenCalled();
  });
});
