import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "check-agent-tooling.mjs");
const roots = [];
const HOUSE_FILES = {
  ".agents/house-rules.md": "rules\n",
  ".agents/cloud-session-start.sh": "start\n",
  ".agents/hooks/format-on-edit.sh": "format\n",
  ".agents/hooks/guard-bash.sh": "guard\n",
  ".agents/hooks/post-compact.sh": "compact\n",
};

function write(root, path, content) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

function skill({ name, description, extra = "" }) {
  return `---\nname: ${name}\ndescription: ${description}\n${extra}---\n\n# ${name}\n`;
}

function lock(files) {
  const hashes = Object.fromEntries(
    Object.entries(files).map(([path, content]) => [path, createHash("sha256").update(content).digest("hex")])
  );
  return `${JSON.stringify({ files: hashes }, null, 2)}\n`;
}

function repo(mutate) {
  const root = mkdtempSync(join(tmpdir(), "agent-tooling-"));
  roots.push(root);
  write(root, "AGENTS.md", "Intro\n\n@.agents/house-rules.md\n");
  write(root, ".cursor/rules/biome.mdc", "---\ndescription: Biome conventions for this repo.\n---\n");
  write(
    root,
    ".agents/skills/third-party/SKILL.md",
    skill({ name: "third-party", description: "A vendored skill whose description is long enough." })
  );
  write(
    root,
    ".agents/skills/mrashidi-demo/SKILL.md",
    skill({
      name: "mrashidi-demo",
      description: "Use when adding a demo page to the site and wiring its tests.",
      extra: "disable-model-invocation: false\n",
    })
  );
  for (const [path, content] of Object.entries(HOUSE_FILES)) {
    write(root, path, content);
  }
  write(root, ".agents/house-rules.lock.json", lock(HOUSE_FILES));
  write(root, "docs/agent/stack.md", "See [decisions](../decisions/README.md).\n");
  write(root, "docs/decisions/README.md", "Decision index.\n");
  mkdirSync(join(root, ".cursor"), { recursive: true });
  mkdirSync(join(root, ".claude"), { recursive: true });
  symlinkSync("../.agents/skills", join(root, ".cursor/skills"));
  symlinkSync("../.agents/skills", join(root, ".claude/skills"));
  mutate?.(root);
  return root;
}

const run = (root) => spawnSync(process.execPath, [script, root], { encoding: "utf8" });

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("the agent tooling check", () => {
  it("passes a repo whose skills, lock, links, and skill hosts are in place", () => {
    const result = run(repo());
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Agent tooling OK \(2 skills/);
  });

  it("fails when a skill name does not match its folder or a project skill is missing its trigger", () => {
    const named = run(
      repo((root) => {
        write(
          root,
          ".agents/skills/mrashidi-demo/SKILL.md",
          skill({
            name: "other",
            description: "Use when adding a demo page to the site and wiring its tests.",
            extra: "disable-model-invocation: false\n",
          })
        );
      })
    );
    assert.equal(named.status, 1);
    assert.match(named.stderr, /Skill name must match its folder: mrashidi-demo/);

    const trigger = run(
      repo((root) => {
        write(
          root,
          ".agents/skills/mrashidi-demo/SKILL.md",
          skill({
            name: "mrashidi-demo",
            description: "Adds a demo page to the site and wires its tests for later.",
            extra: "disable-model-invocation: false\n",
          })
        );
      })
    );
    assert.match(trigger.stderr, /needs a "Use when" trigger/);
  });

  it("fails when a project skill can be invoked by the model flag, a rule has no description, or a link is broken", () => {
    const invocation = run(
      repo((root) => {
        write(
          root,
          ".agents/skills/mrashidi-demo/SKILL.md",
          skill({
            name: "mrashidi-demo",
            description: "Use when adding a demo page to the site and wiring its tests.",
          })
        );
      })
    );
    assert.match(invocation.stderr, /disable-model-invocation: false/);

    const rule = run(
      repo((root) => {
        write(root, ".cursor/rules/biome.mdc", "---\ntitle: no description\n---\n");
      })
    );
    assert.match(rule.stderr, /Rule missing description/);

    const link = run(
      repo((root) => {
        write(root, "docs/agent/stack.md", "See [missing](../missing.md).\n");
      })
    );
    assert.match(link.stderr, /Broken link in docs\/agent\/stack.md/);
  });

  it("fails when a vendored house file was edited, the lock is missing, or AGENTS.md does not import the rules", () => {
    const edited = run(
      repo((root) => {
        write(root, ".agents/house-rules.md", "changed\n");
      })
    );
    assert.match(edited.stderr, /Vendored house file edited/);

    const unlocked = run(
      repo((root) => {
        rmSync(join(root, ".agents/house-rules.lock.json"));
      })
    );
    assert.match(unlocked.stderr, /Missing .agents\/house-rules.lock.json/);

    const imported = run(
      repo((root) => {
        write(root, "AGENTS.md", "No import here.\n");
      })
    );
    assert.match(imported.stderr, /AGENTS.md must import the house rules/);
  });

  it("fails when a skill host is missing or is not the expected symlink", () => {
    const missing = run(
      repo((root) => {
        rmSync(join(root, ".cursor/skills"));
      })
    );
    assert.match(missing.stderr, /Missing .cursor\/skills/);

    const wrong = run(
      repo((root) => {
        rmSync(join(root, ".claude/skills"));
        mkdirSync(join(root, ".claude/skills"));
      })
    );
    assert.match(wrong.stderr, /.claude\/skills must be a symlink/);
  });

  it("fails when there are no skills or a skill file is missing", () => {
    const empty = run(
      repo((root) => {
        rmSync(join(root, ".agents/skills"), { recursive: true });
        mkdirSync(join(root, ".agents/skills"));
      })
    );
    assert.match(empty.stderr, /No skills found/);

    const missing = run(
      repo((root) => {
        rmSync(join(root, ".agents/skills/third-party/SKILL.md"));
      })
    );
    assert.match(missing.stderr, /Missing skill: .agents\/skills\/third-party\/SKILL.md/);
  });
});
