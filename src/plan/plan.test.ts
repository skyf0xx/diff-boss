import { describe, expect, it } from "vitest";
import {
  UNPLANNED_HEADER,
  UNPLANNED_TITLE,
  formatProblems,
  type Hunk,
  type HunkApplyResult,
  type PlanningInput,
  type Problem,
  type ScratchIndex,
} from "../contract";
import { buildReviewState, planBase, validatePlan } from "./index";

const hunk = (id: string, file: string): Hunk => ({
  id,
  file,
  status: "modified",
  header: "@@ -1 +1 @@",
  patch: `patch-${id}`,
});
// a.ts has three hunks, b.ts one, c.ts one.
const input: PlanningInput = {
  hunks: [hunk("a1", "a.ts"), hunk("a2", "a.ts"), hunk("a3", "a.ts"), hunk("b1", "b.ts"), hunk("c1", "c.ts")],
  recentCommits: [],
};

function fakeIndex(failIds: string[] = []): ScratchIndex & { calls: string[][] } {
  const calls: string[][] = [];
  return {
    calls,
    async apply(hunks): Promise<HunkApplyResult[]> {
      calls.push(hunks.map((h) => h.id));
      return hunks.map((h) =>
        failIds.includes(h.id) ? { id: h.id, ok: false, reason: "patch does not apply" } : { id: h.id, ok: true },
      );
    },
  };
}

const run = (plan: unknown, idx = fakeIndex()) =>
  validatePlan(typeof plan === "string" ? plan : JSON.stringify(plan), input, idx);
const lines = (r: { problems: Problem[] }) => formatProblems(r.problems);
const shape = (r: Awaited<ReturnType<typeof run>>) =>
  r.stages?.map((s) => [s.header, s.hunks.map((h) => `${h.id}:${h.summary}`)]);

describe("validatePlan", () => {
  it("expands a whole file to its hunks, in diff order", async () => {
    const idx = fakeIndex();
    const r = await run({ stages: [{ header: "feat(a): add a", files: { "a.ts": "A now works.", "b.ts": "" } }, { header: "fix: c", files: { "c.ts": "Adds c." } }] }, idx);
    expect(r.problems).toEqual([]);
    expect(shape(r)).toEqual([
      ["feat(a): add a", ["a1:A now works.", "a2:A now works.", "a3:A now works.", "b1:"]],
      ["fix: c", ["c1:Adds c."]],
    ]);
    expect(idx.calls).toEqual([["a1", "a2", "a3", "b1", "c1"]]);
  });

  it("lets path#n claim a hunk before the whole-file key takes the rest", async () => {
    const r = await run({ stages: [{ header: "feat: a", files: { "a.ts": "Adds most of a." } }, { header: "test: a", files: { "a.ts#2": "Adds the second.", "b.ts": "" } }] });
    expect(shape(r)).toEqual([
      ["feat: a", ["a1:Adds most of a.", "a3:Adds most of a."]],
      ["test: a", ["a2:Adds the second.", "b1:"]],
      [UNPLANNED_HEADER, ["c1:"]],
    ]);
  });

  it("puts unclaimed hunks in a final unplanned stage and drops stages left empty", async () => {
    const r = await run({ stages: [{ header: "feat: one", files: { "a.ts#1": "", "a.ts#2": "", "a.ts#3": "" } }, { header: "feat: empty", files: { "a.ts": "" } }] });
    expect(shape(r)).toEqual([
      ["feat: one", ["a1:", "a2:", "a3:"]],
      [UNPLANNED_HEADER, ["b1:", "c1:"]],
    ]);
    expect(shape(await run({ stages: [] }))).toEqual([[UNPLANNED_HEADER, ["a1:", "a2:", "a3:", "b1:", "c1:"]]]);
  });

  it("reports bad JSON and the wrong shape", async () => {
    expect(lines(await run("nope"))[0]).toMatch(/^✗ json: not valid JSON/);
    expect(lines(await run({ stages: [{ header: "feat: x", hunks: [] }] }))[0]).toMatch(/^✗ json: expected .* wrong at stages.0.files/);
  });

  it("reports bad and long headers", async () => {
    const long = `feat: ${"x".repeat(70)}`;
    const r = await run({ stages: [{ header: "added stuff", files: { "a.ts": "" } }, { header: long, files: { "b.ts": "" } }, { header: "feat(A): x", files: {} }] });
    expect(lines(r)).toEqual([
      expect.stringMatching(/^✗ stages\[0\]\.header: "added stuff" isn't type\(scope\): description/),
      `✗ stages[1].header: ${long.length} characters, the limit is 72`,
      expect.stringMatching(/^✗ stages\[2\]\.header/),
    ]);
  });

  it("reports unknown files, out-of-range hunks and double claims", async () => {
    const r = await run({ stages: [{ header: "feat: x", files: { "z.ts": "", "a.ts#4": "", "b.ts#1": "", "c.ts": "" } }, { header: "fix: y", files: { "b.ts#1": "", "c.ts": "" } }] });
    expect(lines(r)).toEqual([
      "✗ stages[0].files: z.ts: no unstaged changes in that file",
      "✗ stages[0].files: a.ts#4: the file has 3 hunks",
      "✗ stages[1].files: b.ts#1 is listed twice",
      "✗ stages[1].files: c.ts is listed twice: the file has 1 hunk, which can't be split. List c.ts once, in one stage",
    ]);
  });

  it("says how to fix a split the file doesn't allow, and one it does", async () => {
    const r = await run({ stages: [{ header: "feat: x", files: { "c.ts#2": "", "a.ts": "" } }, { header: "fix: y", files: { "a.ts": "" } }] });
    expect(lines(r)).toEqual([
      "✗ stages[0].files: c.ts#2: the file has 1 hunk, which can't be split. List c.ts once, in one stage",
      "✗ stages[1].files: a.ts is listed twice, use a.ts#n to split it",
    ]);
  });

  it("reports a hunk that doesn't apply in plan order", async () => {
    const r = await run({ stages: [{ header: "feat: x", files: { "a.ts": "" } }] }, fakeIndex(["a2"]));
    expect(lines(r)).toEqual(["✗ order: a.ts: a hunk doesn't apply after the ones before it (patch does not apply)"]);
  });

  describe("check lines", () => {
    const at = (id: string, file: string, header: string): Hunk => ({ ...hunk(id, file), patch: `--- a\n+++ b\n${header}\n+x\n` });
    const placed: PlanningInput = {
      hunks: [at("m1", "m.ts", "@@ -1,2 +1,3 @@"), at("m2", "m.ts", "@@ -20 +21,4 @@ f()"), at("d1", "d.ts", "@@ -1,3 +0,0 @@")],
      recentCommits: [],
    };
    const plan = (files: Record<string, string>) => validatePlan(JSON.stringify({ stages: [{ header: "feat: x", files }] }), placed, fakeIndex());

    it("gives each check to the hunk holding its line, and takes it out of the summary", async () => {
      const r = await plan({ "m.ts": "Adds `m` to n.\nCheck 24: Save will fail.\nCheck: Callers will break.\nCheck 3: Load will fail.", "d.ts": "Check: Callers will break." });
      expect(r.stages![0]!.hunks).toEqual([
        { id: "m1", summary: "Adds `m` to n.", checks: [{ text: "Callers will break." }, { line: 3, text: "Load will fail." }] },
        { id: "m2", summary: "Adds `m` to n.", checks: [{ line: 24, text: "Save will fail." }] },
        { id: "d1", summary: "", checks: [{ text: "Callers will break." }] },
      ]);
      expect(buildReviewState(r.stages!, placed.hunks).stages[0]!.hunks[1]!.checks).toEqual([{ line: 24, text: "Save will fail." }]);
    });

    it("rejects a line outside the change", async () => {
      expect(lines(await plan({ "m.ts": "Check 10: Save will fail.", "d.ts": "Check 2: Save will fail." }))).toEqual([
        '✗ stages[0].files: m.ts: "Check 10:" is outside the change, which covers lines 1-3, 21-24 of the new file',
        '✗ stages[0].files: d.ts: "Check 2:" names a line, but the change leaves none in the file. Write "Check:"',
      ]);
      expect(lines(await plan({ "m.ts#1": "Check 22: Save will fail." }))[0]).toContain("covers lines 1-3 of");
    });

    it("reports every sentence that isn't in an allowed form", async () => {
      expect(lines(await plan({ "m.ts": "Adds `m`, a helper.\nCheck 3: Load fails.", "d.ts": "" }))).toEqual([
        expect.stringMatching(/^✗ stages\[0\]\.files: m\.ts: "Adds `m`, a helper\.": remove ","/),
        expect.stringMatching(/^✗ stages\[0\]\.files: m\.ts: "Load fails\.": write "Object will effect\."/),
      ]);
    });
  });
});

describe("branch plans", () => {
  const branch = { name: "feat/x", base: "main" };
  const runBranch = (stages: unknown[], idx = fakeIndex()) =>
    validatePlan(JSON.stringify({ base: "main", stages }), { ...input, branch }, idx);

  it("keeps the reading order without the order check, and titles the rest plainly", async () => {
    const idx = fakeIndex(["b1"]);
    const r = await runBranch([{ header: "Core rule", files: { "b.ts": "Adds b." } }, { header: "Callers", files: { "a.ts": "" } }], idx);
    expect(shape(r)).toEqual([
      ["Core rule", ["b1:Adds b."]],
      ["Callers", ["a1:", "a2:", "a3:"]],
      [UNPLANNED_TITLE, ["c1:"]],
    ]);
    expect(idx.calls).toEqual([]);
    expect(buildReviewState(r.stages!, input.hunks, branch).branch).toEqual(branch);
  });

  it("rejects commit headers, long titles and unchanged files, and still checks sentences", async () => {
    const r = await runBranch([{ header: "feat: x", files: { "z.ts": "" } }, { header: "X".repeat(73), files: { "a.ts": "Adds a, b." } }]);
    expect(lines(r)).toEqual([
      expect.stringMatching(/^✗ stages\[0\]\.header: "feat: x" isn't a plain title/),
      "✗ stages[1].header: 73 characters, the limit is 72",
      expect.stringMatching(/^✗ stages\[1\]\.files: a\.ts: .*remove ","/),
      "✗ stages[0].files: z.ts: the branch doesn't change that file",
    ]);
  });

  it("points a plan of a clean tree at the base key", async () => {
    const r = await validatePlan('{"stages":[]}', { hunks: [], recentCommits: [] }, fakeIndex());
    expect(lines(r)[0]).toMatch(/^✗ changes: nothing is unstaged.*"base"/);
  });

  it("reads the base, and rejects one git would take as an option", async () => {
    expect(planBase('{"base":"origin/main","stages":[]}')).toBe("origin/main");
    expect(planBase('{"stages":[]}')).toBeUndefined();
    expect(planBase("nope")).toBeUndefined();
    expect(planBase('{"base":"--all","stages":[]}')).toBeUndefined();
    expect(lines(await run({ base: "--all", stages: [] }))[0]).toMatch(/wrong at base$/);
  });
});

describe("review state", () => {
  it("numbers hunks across stages and carries summaries", () => {
    const state = buildReviewState(
      [{ header: "feat: x", hunks: [{ id: "b1", summary: "B." }] }, { header: "fix: y", hunks: [{ id: "a1", summary: "" }] }],
      input.hunks,
    );
    expect(state.stages.map((s) => [s.header, s.commitMessage, s.hunks.map((h) => [h.number, h.file, h.summary])])).toEqual([
      ["feat: x", "feat: x", [[1, "b.ts", "B."]]],
      ["fix: y", "fix: y", [[2, "a.ts", ""]]],
    ]);
  });

  it("throws for an id it cannot resolve", () => {
    expect(() => buildReviewState([{ header: "feat: x", hunks: [{ id: "zz", summary: "" }] }], input.hunks)).toThrow(/zz/);
  });
});
