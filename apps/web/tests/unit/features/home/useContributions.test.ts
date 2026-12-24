import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useContributions } from "@/features/home/useContributions";

const payload = {
  contributions: [{ date: "2026-01-05", count: 3, level: 2 }],
  total: 3,
};

describe("useContributions", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the contribution payload from the GitHub API", async () => {
    fetchMock.mockResolvedValue(Response.json(payload));

    const { result } = renderHook(() => useContributions());

    expect(result.current.loading).toBe(true);
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.data).toEqual(payload);
    expect(result.current.error).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith("/api/github/contributions");
  });

  it("sets the error flag when the request fails", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 500 }));

    const { result } = renderHook(() => useContributions());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBe(true);
    expect(result.current.data).toBeNull();
  });

  it("ignores a response that arrives after unmount", async () => {
    let resolveFetch: (value: Response) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );

    const { result, unmount } = renderHook(() => useContributions());
    unmount();
    resolveFetch(Response.json(payload));

    await Promise.resolve();
    expect(result.current.data).toBeNull();
  });
});
