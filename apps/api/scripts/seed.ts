import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ContentSchema } from "@mrashidi/types";
import { buildSeedStatements } from "./seed-sql.ts";

const SECTIONS = ["profile", "about", "experience", "education", "certificates", "skills", "projects", "knowledge"];
const FIXTURES_DIR = resolve(import.meta.dirname, "../../../packages/types/fixtures");

export interface SeedRuntime {
  argv?: string[];
  env?: NodeJS.ProcessEnv;
  execFile?: typeof execFileSync;
  fetch?: typeof fetch;
  now?: () => Date;
  log?: (message: string) => void;
  error?: (message: string) => void;
  exit?: (code: number) => never;
}

export async function seedContent({
  argv = process.argv.slice(2),
  env = process.env,
  execFile = execFileSync,
  fetch: fetcher = fetch,
  now = () => new Date(),
  log = console.log,
  error = console.error,
  exit = process.exit,
}: SeedRuntime = {}): Promise<void> {
  const { values } = parseArgs({
    args: argv,
    options: {
      source: { type: "string", default: env.MR_DATA_DIR ?? FIXTURES_DIR },
      remote: { type: "boolean", default: false },
    },
  });

  const source = resolve(values.source);
  const raw = Object.fromEntries(
    SECTIONS.map((section) => [section, JSON.parse(readFileSync(join(source, `${section}.json`), "utf8"))])
  );
  const parsed = ContentSchema.safeParse(raw);
  if (!parsed.success) {
    error(`Content in ${source} is invalid:`);
    for (const issue of parsed.error.issues) {
      error(`  ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    exit(1);
    return;
  }

  const file = join(mkdtempSync(join(tmpdir(), "mrashidi-seed-")), "seed.sql");
  writeFileSync(file, buildSeedStatements(parsed.data, now()).join("\n"));

  log(`Seeding ${values.remote ? "remote" : "local"} D1 from ${source}`);
  execFile(
    "pnpm",
    ["exec", "wrangler", "d1", "execute", "mrashidi-db", values.remote ? "--remote" : "--local", `--file=${file}`],
    { stdio: "inherit" }
  );

  const revalidateUrl = env.REVALIDATE_URL;
  const revalidateSecret = env.REVALIDATE_SECRET;
  if (values.remote && revalidateUrl && revalidateSecret) {
    const res = await fetcher(revalidateUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${revalidateSecret}` },
    });
    log(`Revalidated the site content cache: ${res.status}`);
    if (!res.ok) {
      exit(1);
    }
  } else if (values.remote) {
    log("Set REVALIDATE_URL and REVALIDATE_SECRET to refresh the site now; otherwise it refreshes within an hour.");
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await seedContent();
}
