import { describe, expect, it } from "vitest";
import { homeHrefForHost, isCapoSurface } from "@/components/layout/useHomeHref";

describe("homeHrefForHost", () => {
  it("keeps Home on the site everywhere but the capo subdomain", () => {
    expect(homeHrefForHost("www.mrashidi.me")).toBe("/");
    expect(homeHrefForHost("localhost")).toBe("/");
  });

  it("sends Home to the main site from the capo subdomain", () => {
    expect(homeHrefForHost("capo.mrashidi.me")).toBe("https://www.mrashidi.me/");
  });
});

describe("isCapoSurface", () => {
  it("matches the Capo page path on the main site", () => {
    expect(isCapoSurface("/projects/capo", "www.mrashidi.me")).toBe(true);
    expect(isCapoSurface("/", "www.mrashidi.me")).toBe(false);
  });

  it("matches the Capo subdomain even when the browser path is /", () => {
    expect(isCapoSurface("/", "capo.mrashidi.me")).toBe(true);
    expect(isCapoSurface("/projects/capo", "capo.mrashidi.me")).toBe(true);
  });
});
