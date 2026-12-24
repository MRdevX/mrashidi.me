import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "fetch-zone-import.mjs");
const roots = [];
const RECORD = {
  id: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  name: "www.mrashidi.me",
  type: "CNAME",
  content: "example.test",
  ttl: 1,
  proxied: true,
};

function repo() {
  const root = mkdtempSync(join(tmpdir(), "zone-import-"));
  roots.push(root);
  mkdirSync(join(root, "infra/live/global"), { recursive: true });
  return root;
}

function mockFetch(root, pages) {
  const mock = join(root, "mock-fetch.mjs");
  writeFileSync(
    mock,
    `const pages = ${JSON.stringify(pages)};
globalThis.fetch = async (url) => {
  const page = Number(new URL(url).searchParams.get("page"));
  return { json: async () => pages[page - 1] };
};
`
  );
  return mock;
}

function run(root, { token = "token", pages, extraEnv = {} } = {}) {
  const args = [script, root];
  if (pages) {
    args.unshift("--import", mockFetch(root, pages));
  }
  const env = { ...process.env, ...extraEnv };
  if (token) {
    env.CLOUDFLARE_API_TOKEN = token;
  } else {
    delete env.CLOUDFLARE_API_TOKEN;
  }
  if (!extraEnv.TF_VAR_cloudflare_api_token) {
    delete env.TF_VAR_cloudflare_api_token;
  }
  return spawnSync(process.execPath, args, { encoding: "utf8", env });
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("the zone import", () => {
  it("fails when no Cloudflare token is set", () => {
    const result = run(repo(), { token: "" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Set TF_VAR_cloudflare_api_token/);
  });

  it("writes import blocks for zone records and skips custom domains", () => {
    const root = repo();
    const result = run(root, {
      pages: [
        {
          success: true,
          result: [
            RECORD,
            {
              ...RECORD,
              id: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
              name: "mrashidi.me",
              type: "A",
              priority: 10,
              comment: "apex",
            },
            { ...RECORD, id: "cccccccccccccccccccccccccccccccc", name: "api.mrashidi.me" },
            { ...RECORD, id: "dddddddddddddddddddddddddddddddd", name: "mail.mrashidi.me", meta: { read_only: true } },
          ],
        },
      ],
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /skip CNAME api\.mrashidi\.me/);
    assert.match(result.stdout, /Wrote 2 records/);
    const records = JSON.parse(readFileSync(join(root, "infra/live/global/dns_records.auto.tfvars.json"), "utf8"));
    assert.equal(records.dns_records.cname_www_aaaaaaaa.content, "example.test");
    assert.equal(records.dns_records.a_apex_bbbbbbbb.priority, 10);
    assert.equal(records.dns_records.a_apex_bbbbbbbb.comment, "apex");
    const imports = readFileSync(join(root, "infra/live/global/imports.tf"), "utf8");
    assert.match(imports, /cloudflare_dns_record.this\["cname_www_aaaaaaaa"\]/);
    assert.match(imports, /e4e27fbd7bfea8bd87ea5094e8373279\/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/);
  });

  it("pages through the Cloudflare API until a short page", () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      ...RECORD,
      id: `${String(index).padStart(32, "0")}`,
      name: `h${index}.mrashidi.me`,
    }));
    const result = run(repo(), {
      pages: [
        { success: true, result: first },
        { success: true, result: [{ ...RECORD, name: "last.mrashidi.me" }] },
      ],
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Wrote 101 records/);
  });

  it("fails when Cloudflare returns an error or a record id is not hex", () => {
    const failed = run(repo(), { pages: [{ success: false, errors: [{ message: "nope" }] }] });
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /Cloudflare API failed/);

    const badId = run(repo(), {
      pages: [{ success: true, result: [{ ...RECORD, id: "not-a-record-id" }] }],
    });
    assert.notEqual(badId.status, 0);
    assert.match(badId.stderr, /Unexpected DNS record id/);
  });

  it("reads the token from TF_VAR_cloudflare_api_token when that is the one set", () => {
    const result = run(repo(), {
      token: "",
      extraEnv: { TF_VAR_cloudflare_api_token: "from-tf" },
      pages: [{ success: true, result: [RECORD] }],
    });
    assert.equal(result.status, 0, result.stderr);
  });
});
