import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  floorProblems,
  inScope,
  judge,
  mergeReports,
  parseLcov,
  percent,
  ranges,
  reachableFloor,
} from "./coverage.mjs";

const lcov = (...rows) => parseLcov(rows.join("\n"));
const lines = (report) => percent([...report.values()].map((file) => file.lines));
const branches = (report) => percent([...report.values()].map((file) => file.branches));

describe("merging coverage results", () => {
  it("counts a line covered when either report ran it", () => {
    const unit = lcov("SF:src/a.ts", "DA:1,1", "DA:2,0", "DA:3,0", "DA:4,0", "end_of_record");
    const again = lcov("SF:src/a.ts", "DA:1,0", "DA:2,3", "DA:3,0", "DA:4,0");
    assert.equal(lines(mergeReports([unit, again])), 50);
  });

  it("matches branches by place on the line, not by the number the reporter gave them", () => {
    const unit = lcov("SF:src/a.ts", "BRDA:5,0,0,1", "BRDA:5,0,1,0");
    const again = lcov("SF:src/a.ts", "BRDA:5,7,0,0", "BRDA:5,7,1,2");
    assert.equal(branches(mergeReports([unit, again])), 100);
  });

  it("keeps a file only one report contains", () => {
    const merged = mergeReports([lcov("SF:src/a.ts", "DA:1,1"), lcov("SF:src/b.ts", "DA:1,0")]);
    assert.deepEqual([...merged.keys()], ["src/a.ts", "src/b.ts"]);
    assert.equal(lines(merged), 50);
  });

  it("gives a file without executable lines full marks", () => {
    assert.equal(lines(lcov("SF:src/plan.types.ts", "LF:0")), 100);
  });
});

describe("scope", () => {
  const scope = {
    include: ["src/**/*.ts", "fixtures/index.ts"],
    leftOut: { "**/*.test.ts": "tests" },
  };

  it("counts source and leaves out what the scope file names", () => {
    assert.ok(inScope("src/project.ts", scope));
    assert.ok(inScope("fixtures/index.ts", scope));
    assert.ok(!inScope("src/project.test.ts", scope));
    assert.ok(!inScope("README.md", scope));
  });
});

describe("floors", () => {
  it("stops at 95 and rounds down", () => {
    assert.equal(reachableFloor(84.99), 84);
    assert.equal(reachableFloor(99.2), 95);
  });

  it("accepts a floor that went up", () => {
    assert.deepEqual(floorProblems({ api: 88 }, { api: 87 }, ["api"]), []);
  });

  it("rejects a floor that went down, was removed, or belongs to nothing", () => {
    assert.match(floorProblems({ api: 86 }, { api: 87 }, ["api"])[0], /lowered from 87 to 86/);
    assert.match(floorProblems({}, { api: 87 }, ["api"])[0], /has tests but no floor/);
    assert.match(floorProblems({ gone: 10 }, {}, [])[0], /has a floor but no tests/);
  });

  it("rejects anything but whole numbers up to 95", () => {
    for (const floor of [87.5, 96, "87", -1]) {
      assert.match(floorProblems({ api: floor }, {}, ["api"])[0], /not a whole number/);
    }
  });
});

it("shortens line lists to ranges and stops after eight", () => {
  assert.equal(ranges([9, 1, 2, 3, 5]), "1-3, 5, 9");
  assert.match(ranges([1, 3, 5, 7, 9, 11, 13, 15, 17, 19]), /, 13, 15 and 2 more$/);
});

it("lists the file whose test this branch changed first", () => {
  const uncovered = (count) => ({
    lines: new Map(Array.from({ length: count }, (_, line) => [line + 1, false])),
    branches: new Map(),
  });
  const { files } = judge({
    report: new Map([
      ["src/big.ts", uncovered(9)],
      ["src/plan.ts", uncovered(1)],
    ]),
    floor: 80,
    sources: [],
    added: [],
    changed: ["src/plan.test.ts"],
  });
  assert.equal(files[0].path, "src/plan.ts");
});
