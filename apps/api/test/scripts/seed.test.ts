import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { seedContent } from "../../scripts/seed.ts";

const FIXTURES = resolve(import.meta.dirname, "../../../../packages/types/fixtures");

function runtime(overrides: Parameters<typeof seedContent>[0] = {}) {
  const execFile = vi.fn();
  const log = vi.fn();
  const error = vi.fn();
  const exit = vi.fn((code: number) => {
    throw new Error(`exit ${code}`);
  });
  return {
    execFile,
    log,
    error,
    exit,
    options: {
      argv: [] as string[],
      env: {},
      execFile,
      fetch: vi.fn(),
      now: () => new Date("2026-01-01T00:00:00Z"),
      log,
      error,
      exit,
      ...overrides,
    },
  };
}

describe("seedContent", () => {
  it("writes seed SQL from the fixtures and applies it to local D1", async () => {
    const { execFile, log, options } = runtime();

    await seedContent(options);

    expect(log).toHaveBeenCalledWith(`Seeding local D1 from ${FIXTURES}`);
    expect(execFile).toHaveBeenCalledOnce();
    const [, args] = execFile.mock.calls[0] as [string, string[]];
    expect(args.slice(0, 6)).toEqual(["exec", "wrangler", "d1", "execute", "mrashidi-db", "--local"]);
    const sql = readFileSync(args[6].replace("--file=", ""), "utf8");
    expect(sql).toContain("DELETE FROM content_sections;");
    expect(sql).toContain("INSERT INTO content_sections");
    expect(sql).toContain("Jane Doe");
  });

  it("reads content from --source", async () => {
    const { execFile, log, options } = runtime({ argv: ["--source", FIXTURES] });

    await seedContent(options);

    expect(log).toHaveBeenCalledWith(`Seeding local D1 from ${FIXTURES}`);
    expect(execFile.mock.calls[0]?.[1]?.[5]).toBe("--local");
  });

  it("stops when the content files fail the schema", async () => {
    const source = mkdtempSync(join(tmpdir(), "mrashidi-seed-invalid-"));
    for (const section of [
      "profile",
      "about",
      "experience",
      "education",
      "certificates",
      "skills",
      "projects",
      "knowledge",
    ]) {
      writeFileSync(join(source, `${section}.json`), section === "profile" ? "{}" : "[]");
    }
    writeFileSync(join(source, "about.json"), "{}");
    writeFileSync(join(source, "knowledge.json"), "{}");
    const { execFile, error, options } = runtime({ argv: ["--source", source] });

    await expect(seedContent(options)).rejects.toThrow("exit 1");
    expect(error.mock.calls[0]?.[0]).toContain(`Content in ${source} is invalid:`);
    expect(execFile).not.toHaveBeenCalled();
  });

  it("applies remote D1 and revalidates the site when the cache secrets are set", async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 204 }));
    const { execFile, log, options } = runtime({
      argv: ["--remote"],
      env: { REVALIDATE_URL: "https://www.example.com/api/revalidate", REVALIDATE_SECRET: "secret" },
      fetch: fetcher,
    });

    await seedContent(options);

    expect(execFile.mock.calls[0]?.[1]?.[5]).toBe("--remote");
    expect(fetcher).toHaveBeenCalledWith("https://www.example.com/api/revalidate", {
      method: "POST",
      headers: { Authorization: "Bearer secret" },
    });
    expect(log).toHaveBeenCalledWith("Revalidated the site content cache: 204");
  });

  it("exits when remote revalidation fails", async () => {
    const { options } = runtime({
      argv: ["--remote"],
      env: { REVALIDATE_URL: "https://www.example.com/api/revalidate", REVALIDATE_SECRET: "secret" },
      fetch: vi.fn(async () => new Response("nope", { status: 500 })),
    });

    await expect(seedContent(options)).rejects.toThrow("exit 1");
  });

  it("tells the operator how to refresh the site when remote secrets are missing", async () => {
    const { log, options } = runtime({ argv: ["--remote"] });

    await seedContent(options);

    expect(log).toHaveBeenCalledWith(
      "Set REVALIDATE_URL and REVALIDATE_SECRET to refresh the site now; otherwise it refreshes within an hour."
    );
  });
});
