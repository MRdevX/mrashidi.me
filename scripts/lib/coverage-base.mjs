import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const FLOORS_PATH = "scripts/coverage-floors.json";

function git(root, args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 2 ** 26 });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")}: ${result.stderr.trim()}`);
  }
  return result.stdout;
}

const paths = (output) => output.split("\0").filter(Boolean);

export function mergeBase(root, ref) {
  try {
    return git(root, ["merge-base", ref, "HEAD"]).trim();
  } catch (cause) {
    throw new Error(`no common commit with ${ref}; fetch it with its history`, { cause });
  }
}

export function headCommit(root) {
  return git(root, ["rev-parse", "HEAD"]).trim();
}

export function readFloors(root) {
  return JSON.parse(readFileSync(resolve(root, FLOORS_PATH), "utf8"));
}

export function floorsAt(root, commit) {
  if (git(root, ["ls-tree", "--name-only", commit, FLOORS_PATH]) === "") {
    return {};
  }
  return JSON.parse(git(root, ["show", `${commit}:${FLOORS_PATH}`]));
}

export function changesSince(root, commit) {
  const diff = ["diff", "--name-only", "--find-renames", "-z"];
  const untracked = paths(git(root, ["ls-files", "--others", "--exclude-standard", "-z"]));
  return {
    added: [...paths(git(root, [...diff, "--diff-filter=A", commit])), ...untracked],
    changed: [...paths(git(root, [...diff, commit])), ...untracked],
  };
}

export function sourceFiles(root) {
  return paths(git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"])).filter((path) =>
    existsSync(resolve(root, path))
  );
}
