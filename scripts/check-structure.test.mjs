import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "check-structure.mjs");
const roots = [];

function write(root, path, content) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), "check-structure-"));
  roots.push(root);
  write(root, "apps/web/src/features/alpha/index.ts", 'export { Alpha } from "./ui/Alpha";\n');
  write(root, "apps/web/src/features/alpha/ui/Alpha.tsx", "export const Alpha = 1;\n");
  for (const [path, content] of Object.entries(files)) {
    write(root, path, content);
  }
  return root;
}

const run = (root) => spawnSync(process.execPath, [script, root], { encoding: "utf8" });

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("cross-slice imports", () => {
  it("allows a public feature entry from another slice and from app", () => {
    const root = repo({
      "apps/web/src/features/beta/index.ts": 'export { Beta } from "./Beta";\n',
      "apps/web/src/features/beta/Beta.ts": 'import { Alpha } from "@/features/alpha";\nexport const Beta = Alpha;\n',
      "apps/web/src/app/page.tsx": 'import { Alpha } from "@/features/alpha";\nexport default Alpha;\n',
      "apps/web/src/features/ask/terminal.ts": 'export { answer } from "./ui/Answer";\n',
      "apps/web/src/features/home/page.ts": 'import { answer } from "@/features/ask/terminal";\nexport { answer };\n',
      "apps/web/src/features/resume/server/index.ts": "export const server = 1;\n",
      "apps/web/src/app/api/route.ts": 'import { server } from "@/features/resume/server";\nexport { server };\n',
    });
    const result = run(root);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Structure OK/);
  });

  it("fails a deep import from another feature and names the public entry to use", () => {
    const root = repo({
      "apps/web/src/features/beta/Beta.ts":
        'import { Alpha } from "@/features/alpha/ui/Alpha";\nexport const Beta = Alpha;\n',
    });
    const result = run(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /cross-slice deep import @\/features\/alpha\/ui\/Alpha/);
    assert.match(result.stderr, /use @\/features\/alpha, \/server, or \/terminal/);
  });

  it("allows a deep import inside the same feature", () => {
    const root = repo({
      "apps/web/src/features/alpha/ui/Panel.tsx":
        'import { Alpha } from "@/features/alpha/ui/Alpha";\nexport const Panel = Alpha;\n',
    });
    assert.equal(run(root).status, 0);
  });

  it("skips node_modules, .next, and files that are not source", () => {
    const root = repo({
      "apps/web/src/features/beta/node_modules/pkg/index.ts": 'import { Alpha } from "@/features/alpha/ui/Alpha";\n',
      "apps/web/src/features/beta/.next/cache.ts": 'import { Alpha } from "@/features/alpha/ui/Alpha";\n',
      "apps/web/src/features/beta/readme.md": 'import { Alpha } from "@/features/alpha/ui/Alpha";\n',
    });
    assert.equal(run(root).status, 0);
  });
});
