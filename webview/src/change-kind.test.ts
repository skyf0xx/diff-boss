import { describe, expect, it } from "vitest";
import type { ReviewHunk } from "../../src/contract";
import { changeKind } from "./change-kind";

const hunk = (body: string, status: ReviewHunk["status"] = "modified"): ReviewHunk => ({
  id: "h",
  number: 1,
  file: "f",
  status,
  summary: "",
  patch: `diff --git a/f b/f\n--- a/f\n+++ b/f\n${body}`,
});
const adds = hunk("@@ -1 +1,2 @@\n keep\n+new\n");
const removes = hunk("@@ -1,2 +1 @@\n keep\n-old\n");

describe("changeKind", () => {
  it("reads one hunk by its changed lines, not its context", () => {
    expect(changeKind([adds])).toBe("added");
    expect(changeKind([removes])).toBe("removed");
    expect(changeKind([hunk("@@ -1 +1 @@\n-old\n+new\n")])).toBe("mixed");
  });
  it("is mixed when hunks differ", () => {
    expect(changeKind([adds, adds])).toBe("added");
    expect(changeKind([adds, removes])).toBe("mixed");
  });
  it("goes by status for whole files, empty ones included", () => {
    expect(changeKind([hunk("", "untracked")])).toBe("added");
    expect(changeKind([hunk("", "added")])).toBe("added");
    expect(changeKind([hunk("", "deleted")])).toBe("removed");
  });
  it("is mixed for a rename or a patch without lines", () => {
    expect(changeKind([hunk("@@ -1 +1,2 @@\n keep\n+new\n", "renamed")])).toBe("mixed");
    expect(changeKind([hunk("")])).toBe("mixed");
  });
});
