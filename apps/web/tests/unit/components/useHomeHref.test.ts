import { describe, expect, it } from "vitest";
import { homeHrefForHost } from "@/components/layout/useHomeHref";

describe("homeHrefForHost", () => {
  it("keeps Home on the site everywhere but the capo subdomain", () => {
    expect(homeHrefForHost("www.mrashidi.me")).toBe("/");
    expect(homeHrefForHost("localhost")).toBe("/");
  });

  it("sends Home to the main site from the capo subdomain", () => {
    expect(homeHrefForHost("capo.mrashidi.me")).toBe("https://www.mrashidi.me/");
  });
});
