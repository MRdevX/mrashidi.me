import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.CV_UPLOAD_TOKEN = "upload-secret";
  return { uploadCV: vi.fn(), validateFile: vi.fn(), checkRateLimit: vi.fn() };
});

vi.mock("@/lib/services/blob", () => ({ uploadCV: mocks.uploadCV }));
vi.mock("@/lib/services/upload-security", () => ({
  pdfUploadSecurity: { validateFile: mocks.validateFile },
}));
vi.mock("@/lib/services/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  getClientIdentifier: () => "1.2.3.4",
}));

import { POST } from "@/app/api/cv/upload/route";

const allowed = { success: true, limit: 3, remaining: 2, reset: new Date(Date.now() + 60_000) };

const upload = (authorization?: string) =>
  POST(
    new NextRequest("https://mrashidi.me/api/cv/upload", {
      method: "POST",
      headers: authorization ? { authorization } : undefined,
    })
  );

describe("POST /api/cv/upload", () => {
  beforeEach(() => {
    mocks.uploadCV.mockReset().mockResolvedValue("cv/cv.pdf");
    mocks.validateFile.mockReset().mockResolvedValue({ isValid: true, errors: [] });
    mocks.checkRateLimit.mockReset().mockResolvedValue(allowed);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("refuses a missing or wrong bearer token", async () => {
    expect((await upload()).status).toBe(401);
    expect((await upload("Bearer wrong")).status).toBe(401);
    expect(mocks.uploadCV).not.toHaveBeenCalled();
  });

  it("replaces the stored CV when the upload token matches", async () => {
    const file = new File(["%PDF-1.4"], "cv.pdf", { type: "application/pdf" });
    // jsdom's File fails Node 24's multipart parser, so the route reads this file directly.
    vi.spyOn(NextRequest.prototype, "formData").mockResolvedValue({
      get: (name: string) => (name === "file" ? file : null),
    } as FormData);

    const res = await upload("Bearer upload-secret");

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, pathname: "cv/cv.pdf" });
    expect(mocks.validateFile).toHaveBeenCalledWith(file);
    expect(mocks.uploadCV).toHaveBeenCalledWith(file);
  });
});
