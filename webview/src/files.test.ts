import { describe, expect, it } from "vitest";
import type { ReviewHunk, ReviewStage } from "../../src/contract";
import { fileProgress, shortHeader, shortNames } from "./files";

const stage = (id: string, committed: boolean, ...hunks: [number, string, ReviewHunk["status"]][]): ReviewStage => ({
  id,
  header: "feat: x",
  commitMessage: "feat: x",
  committed,
  hunks: hunks.map(([number, file, status]) => ({ id: `h${number}`, number, file, status, patch: "", summary: "" })),
});

describe("shortNames", () => {
  it("adds folders only where names clash", () => {
    expect(shortNames(["src/a.ts", "src/b.ts"])).toEqual(["a.ts", "b.ts"]);
    expect(shortNames(["src/x/index.ts", "src/y/index.ts", "src/b.ts"])).toEqual(["x/index.ts", "y/index.ts", "b.ts"]);
    expect(shortNames(["index.ts", "src/index.ts"])).toEqual(["index.ts", "src/index.ts"]);
  });
});

describe("fileProgress", () => {
  it("counts a file's changes across stages and targets the first open one", () => {
    const files = fileProgress([
      stage("s1", true, [1, "src/a.ts", "modified"], [2, "src/b.ts", "deleted"]),
      stage("s2", false, [3, "src/a.ts", "modified"]),
    ]);
    expect(files).toMatchObject([
      { path: "src/a.ts", label: "a.ts", total: 2, done: 1, stageIds: ["s1", "s2"], target: { stageId: "s2", hunkId: "h3" } },
      { path: "src/b.ts", kind: "deleted", total: 1, done: 1, target: { stageId: "s1", hunkId: "h2" } },
    ]);
  });
  it("tells new and deleted files from edited ones", () => {
    const files = fileProgress([
      stage("s1", false, [1, "a", "untracked"], [2, "b", "added"], [3, "c", "deleted"], [4, "d", "modified"], [5, "e", "renamed"]),
    ]);
    expect(files.map((f) => f.kind)).toEqual(["new", "new", "deleted", "edited", "edited"]);
  });
  it("keeps the plan's order after a stage is split", () => {
    const files = fileProgress([stage("s1", true, [2, "b", "modified"]), stage("s1+", false, [1, "a", "modified"])]);
    expect(files.map((f) => f.path)).toEqual(["a", "b"]);
  });
});

describe("shortHeader", () => {
  it("drops the type and scope", () => {
    expect(shortHeader("fix(math)!: reject zero")).toBe("Reject zero");
    expect(shortHeader("chore: unplanned changes")).toBe("Unplanned changes");
    expect(shortHeader("no type")).toBe("No type");
  });
});
