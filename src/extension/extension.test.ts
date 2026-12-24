import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { Hunk } from "../contract/hunk";
import type { HostToWebview } from "../contract/messages";
import { GitCommandError } from "../contract/ports";
import type { GitPort } from "../contract/ports";
import { LaunchRefusedError, resolveRepoPath } from "./activate";
import { ReviewController, type ControllerDeps, type PlanSource } from "./controller";
import { firstNewLine } from "./hunk-location";
import { FilePlanSource, PLAN_FILE, RESULT_FILE, handoffDir, isPending, repoForHandoffDir } from "./handoff";
import { runGitChecked } from "../git";
import { buildCsp, renderHtml } from "./panel";

const tmp = () => realpathSync(mkdtempSync(join(tmpdir(), "db-unit-")));

describe("firstNewLine", () => {
  const withHunk = (h: string) => `diff --git a/f b/f\n--- a/f\n+++ b/f\n${h}\n-x\n+y\n`;
  it("reads the new-side start of the first hunk header in a patch", () => {
    expect(firstNewLine(withHunk("@@ -10,4 +12,6 @@ fn"))).toBe(12);
    expect(firstNewLine(withHunk("@@ -1 +1 @@"))).toBe(1);
    expect(firstNewLine(withHunk("@@ -3,2 +0,0 @@"))).toBe(1);
    expect(firstNewLine("diff --git a/f b/f\nnew mode 100755\n")).toBe(1);
  });
  it("uses the first @@ only", () => {
    expect(firstNewLine(withHunk("@@ -2 +5 @@") + "@@ -40 +90 @@\n")).toBe(5);
  });
});

describe("renderHtml", () => {
  const html = `<head><script type="module" crossorigin src="./assets/a.js"></script><link rel="stylesheet" href="./assets/a.css"></head>`;
  const out = renderHtml(html, { nonce: "N0NCE", cspSource: "SRC", assetUri: (r) => `vsc://x/${r}` });
  it("rewrites asset URIs, injects the nonce and sets the CSP", () => {
    expect(out).toContain('src="vsc://x/assets/a.js"');
    expect(out).toContain('href="vsc://x/assets/a.css"');
    expect(out).toContain('<script nonce="N0NCE" type="module"');
    expect(out).toContain(`content="${buildCsp("N0NCE", "SRC")}"`);
    expect(buildCsp("n", "S")).toBe(
      "default-src 'none'; script-src 'nonce-n' S; style-src S; font-src S; img-src S data:",
    );
  });
});

describe("renderHtml CSP placement", () => {
  it("puts the CSP meta before every script and link, and the script carries the nonce", () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="./assets/a.css"><script type="module" src="./assets/a.js"></script></head><body></body></html>`;
    const out = renderHtml(html, { nonce: "N0NCE", cspSource: "SRC", assetUri: (r) => `vsc://x/${r}` });
    const meta = out.indexOf("Content-Security-Policy");
    const script = out.indexOf("<script");
    expect(meta).toBeGreaterThan(-1);
    expect(meta).toBeLessThan(script);
    expect(meta).toBeLessThan(out.indexOf("<link"));
    expect(meta).toBeLessThan(out.indexOf('<meta charset'));
    expect(out.slice(script)).toMatch(/^<script nonce="N0NCE" type="module"/);
  });
});

describe("resolveRepoPath", () => {
  it("defaults to the first folder, accepts inside paths, refuses outside ones", () => {
    const a = tmp();
    const b = tmp();
    mkdirSync(join(a, "sub"));
    expect(resolveRepoPath(undefined, [a, b])).toBe(a);
    expect(resolveRepoPath(join(a, "sub"), [a])).toBe(join(a, "sub"));
    expect(() => resolveRepoPath(b, [a])).toThrow(LaunchRefusedError);
    expect(() => resolveRepoPath(join(a, "..", "x"), [a])).toThrow(LaunchRefusedError);
    expect(() => resolveRepoPath(join(a, ".."), [a])).toThrow(/outside the open workspace folders/);
    expect(() => resolveRepoPath(undefined, [])).toThrow(LaunchRefusedError);
    rmSync(a, { recursive: true });
    rmSync(b, { recursive: true });
  });
  it("refuses a symlink inside the workspace that points outside it", () => {
    const ws = tmp();
    const outside = tmp();
    symlinkSync(outside, join(ws, "escape"));
    expect(() => resolveRepoPath(join(ws, "escape"), [ws])).toThrow(/outside the open workspace folders/);
  });
  it("returns the real path of an accepted symlink", () => {
    const ws = tmp();
    mkdirSync(join(ws, "real"));
    symlinkSync(join(ws, "real"), join(ws, "alias"));
    expect(resolveRepoPath(join(ws, "alias"), [ws])).toBe(join(ws, "real"));
  });
  it("refuses a target that cannot be resolved", () => {
    const ws = tmp();
    expect(() => resolveRepoPath(join(ws, "missing"), [ws])).toThrow(LaunchRefusedError);
  });
  it("accepts a directory literally named ..foo", () => {
    const ws = tmp();
    mkdirSync(join(ws, "..foo"));
    expect(resolveRepoPath(join(ws, "..foo"), [ws])).toBe(join(ws, "..foo"));
  });
  it("refuses a sibling that shares the folder name as a prefix", () => {
    const root = tmp();
    mkdirSync(join(root, "repo"));
    mkdirSync(join(root, "repo-evil"));
    expect(() => resolveRepoPath(join(root, "repo-evil"), [join(root, "repo")])).toThrow(LaunchRefusedError);
  });
  it("sees through a symlinked folder", () => {
    const real = tmp();
    const holder = tmp();
    const link = join(holder, "link");
    symlinkSync(real, link);
    expect(resolveRepoPath(real, [link])).toBe(real);
  });
});

const hunk = (id: string, file: string, at = "@@ -1 +1 @@"): Hunk => {
  const header = `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n`;
  return { id, file, status: "modified", header, patch: `${header}${at}\n-x\n+y\n` };
};

const goodPlan = JSON.stringify({
  stages: [
    { header: "feat(a): change a", files: { "a.ts": "Changes a line." } },
    { header: "fix(b): change b", files: { "b.ts": "Changes a line." } },
  ],
});

function memorySource(text: string | (() => string)): PlanSource & { reports: unknown[] } {
  const reports: unknown[] = [];
  return {
    reports,
    readPlan: async () => (typeof text === "string" ? text : text()),
    report: async (r) => void reports.push(r),
  };
}

function setup(over: Partial<ControllerDeps> = {}) {
  const posted: HostToWebview[] = [];
  const hunks = [hunk("h1", "a.ts"), hunk("h2", "b.ts", "@@ -5,2 +7,3 @@")];
  const git: GitPort = {
    collect: vi.fn(async () => ({ hunks, recentCommits: [] })),
    collectBranch: vi.fn(async (base: string) => ({
      ok: true as const,
      input: { hunks, branch: { name: "feat/x", base }, recentCommits: [] },
    })),
    recentCommits: vi.fn(async () => []),
    checkApplies: vi.fn(async () => ({ ok: true as const })),
    stage: vi.fn(async () => {}),
    unstage: vi.fn(async () => {}),
    discard: vi.fn(async () => {}),
    hasStaged: vi.fn(async () => false),
    commit: vi.fn(async () => {}),
  };
  const host = { post: (m: HostToWebview) => void posted.push(m), showError: vi.fn(), openFile: vi.fn(async () => {}) };
  const controller = new ReviewController({
    git,
    repoRoot: async () => "/repo",
    scratchIndex: { apply: async (hs) => hs.map((h) => ({ id: h.id, ok: true as const })) },
    planSource: memorySource(goodPlan),
    host,
    ...over,
  });
  return { controller, git, host, posted };
}

describe("ReviewController", () => {
  it("posts loading, then review", async () => {
    const { controller, posted } = setup();
    await controller.start();
    expect(posted.map((m) => m.type)).toEqual(["loading", "review"]);
  });

  it("turns a GitCommandError into a failed state", async () => {
    const { controller, posted, git, host } = setup();
    vi.mocked(git.collect).mockRejectedValue(new GitCommandError("git broke", ["status"], 128, "fatal: not a repo\n"));
    await controller.start();
    expect(posted.at(-1)).toMatchObject({ type: "failed" });
    expect(host.showError).toHaveBeenCalledWith("diff-boss: Git failed: fatal: not a repo");
  });

  it("posts and reports the problems of a rejected plan", async () => {
    const planSource = memorySource("not json");
    const { controller, posted } = setup({ planSource });
    await controller.start();
    expect(posted.at(-1)).toMatchObject({ type: "failed" });
    expect(planSource.reports).toEqual([{ ok: false, problems: [expect.objectContaining({ field: "json" })] }]);
  });

  it("commits the stored patches and never recollects", async () => {
    const { controller, git } = setup();
    await controller.start();
    await controller.handleMessage({ type: "commit", stageId: "s1", message: "m" });
    expect(git.stage).toHaveBeenCalledWith(expect.objectContaining({ id: "h1", patch: hunk("h1", "a.ts").patch }));
    expect(git.collect).toHaveBeenCalledTimes(1);
  });

  it("checks before acting and posts stale on failure, then refuses until rerun", async () => {
    const { controller, git, posted } = setup();
    await controller.start();
    vi.mocked(git.checkApplies).mockResolvedValue({ ok: false, reason: "drift" });
    await controller.handleMessage({ type: "commit", stageId: "s1", message: "m" });
    expect(posted.at(-1)).toEqual({ type: "stale" });
    expect(git.stage).not.toHaveBeenCalled();
    expect(git.commit).not.toHaveBeenCalled();
    await controller.handleMessage({ type: "commit", stageId: "s2", message: "m" });
    expect(git.checkApplies).toHaveBeenCalledTimes(1);
  });

  it("discards only after confirm", async () => {
    const { controller, git, posted } = setup();
    await controller.start();
    await controller.handleMessage({ type: "requestDiscard", hunkId: "h1" });
    expect(posted.at(-1)).toEqual({ type: "confirmDiscard", hunkId: "h1" });
    expect(git.discard).not.toHaveBeenCalled();
    await controller.handleMessage({ type: "confirmDiscard", hunkId: "h1" });
    expect(git.checkApplies).toHaveBeenCalledWith(expect.objectContaining({ id: "h1" }), "discard");
    expect(git.discard).toHaveBeenCalledTimes(1);
    expect(posted.at(-1)).toMatchObject({ state: { stages: [{ id: "s2" }] } });
  });

  it("commits any stage, with the edited message", async () => {
    const { controller, git, posted } = setup();
    await controller.start();
    await controller.handleMessage({ type: "commit", stageId: "s2", message: "fix(b): edited" });
    expect(git.stage).toHaveBeenCalledTimes(1);
    expect(git.commit).toHaveBeenCalledWith("fix(b): edited");
    expect(posted.at(-1)).toMatchObject({
      type: "review",
      state: { stages: [{ committed: false }, { committed: true, commitMessage: "fix(b): edited" }] },
    });
  });

  const onePlan = JSON.stringify({ stages: [{ header: "feat: both", files: { "a.ts": "Changes a.", "b.ts": "Changes b." } }] });

  it("refuses a commit while other changes are staged", async () => {
    const { controller, git, host, posted } = setup();
    await controller.start();
    vi.mocked(git.hasStaged).mockResolvedValue(true);
    await controller.handleMessage({ type: "commit", stageId: "s1", message: "m" });
    expect(git.stage).not.toHaveBeenCalled();
    expect(host.showError).toHaveBeenCalledWith(expect.stringContaining("already staged"));
    expect(posted.at(-1)?.type).toBe("review");
  });

  it("unstages in reverse when the commit fails, and keeps the review", async () => {
    const { controller, git, host, posted } = setup({ planSource: memorySource(onePlan) });
    await controller.start();
    vi.mocked(git.commit).mockRejectedValue(new GitCommandError("x", [], 1, "hook said no"));
    await controller.handleMessage({ type: "commit", stageId: "s1", message: "m" });
    expect(vi.mocked(git.unstage).mock.calls.map(([h]) => h.id)).toEqual(["h2", "h1"]);
    expect(host.showError).toHaveBeenCalledWith("diff-boss: Git failed: hook said no");
    expect(posted.at(-1)).toMatchObject({ type: "review", state: { stages: [{ committed: false }] } });
  });

  it("unstages what it staged when a later hunk no longer applies", async () => {
    const { controller, git, posted } = setup({ planSource: memorySource(onePlan) });
    await controller.start();
    vi.mocked(git.checkApplies).mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, reason: "drift" });
    await controller.handleMessage({ type: "commit", stageId: "s1", message: "m" });
    expect(vi.mocked(git.unstage).mock.calls.map(([h]) => h.id)).toEqual(["h1"]);
    expect(git.commit).not.toHaveBeenCalled();
    expect(posted.at(-1)).toEqual({ type: "stale" });
  });

  describe("host-side guards", () => {
    it("ignores a commit with a blank message or an unknown stage", async () => {
      const { controller, git } = setup();
      await controller.start();
      await controller.handleMessage({ type: "commit", stageId: "s1", message: "  " });
      await controller.handleMessage({ type: "commit", stageId: "s9", message: "m" });
      expect(git.stage).not.toHaveBeenCalled();
      expect(git.commit).not.toHaveBeenCalled();
    });

    it("ignores a second commit of an already committed stage", async () => {
      const { controller, git } = setup();
      await controller.start();
      await controller.handleMessage({ type: "commit", stageId: "s1", message: "m" });
      await controller.handleMessage({ type: "commit", stageId: "s1", message: "again" });
      expect(git.commit).toHaveBeenCalledTimes(1);
    });

    it("refuses to discard a committed hunk", async () => {
      const { controller, git } = setup();
      await controller.start();
      await controller.handleMessage({ type: "commit", stageId: "s1", message: "m" });
      await controller.handleMessage({ type: "requestDiscard", hunkId: "h1" });
      await controller.handleMessage({ type: "confirmDiscard", hunkId: "h1" });
      expect(git.discard).not.toHaveBeenCalled();
    });

    it("ignores confirmDiscard without a pending request", async () => {
      const { controller, git } = setup();
      await controller.start();
      await controller.handleMessage({ type: "confirmDiscard", hunkId: "h1" });
      expect(git.discard).not.toHaveBeenCalled();
    });

    it("ignores confirmDiscard for a different hunk than requested", async () => {
      const { controller, git } = setup();
      await controller.start();
      await controller.handleMessage({ type: "requestDiscard", hunkId: "h1" });
      await controller.handleMessage({ type: "confirmDiscard", hunkId: "h2" });
      expect(git.discard).not.toHaveBeenCalled();
    });

    it("uses a pending request once", async () => {
      const { controller, git } = setup();
      await controller.start();
      await controller.handleMessage({ type: "requestDiscard", hunkId: "h1" });
      await controller.handleMessage({ type: "confirmDiscard", hunkId: "h1" });
      await controller.handleMessage({ type: "confirmDiscard", hunkId: "h1" });
      expect(git.discard).toHaveBeenCalledTimes(1);
    });

    it("clears a pending request on any other action", async () => {
      const { controller, git } = setup();
      await controller.start();
      await controller.handleMessage({ type: "requestDiscard", hunkId: "h1" });
      await controller.handleMessage({ type: "openFile", hunkId: "h2" });
      await controller.handleMessage({ type: "confirmDiscard", hunkId: "h1" });
      expect(git.discard).not.toHaveBeenCalled();
    });

    it("clears a pending request even when the actions are sent back to back", async () => {
      const { controller, git } = setup();
      await controller.start();
      void controller.handleMessage({ type: "requestDiscard", hunkId: "h1" });
      void controller.handleMessage({ type: "openFile", hunkId: "h2" });
      void controller.handleMessage({ type: "confirmDiscard", hunkId: "h1" });
      await controller.idle();
      expect(git.discard).not.toHaveBeenCalled();
    });

  });

  describe("branch review", () => {
    const branchPlan = JSON.stringify({ base: "main", stages: [{ header: "Second file first", files: { "b.ts": "Changes b." } }] });

    it("reviews the branch when the plan names a base", async () => {
      const planSource = memorySource(branchPlan);
      const { controller, git, posted } = setup({ planSource });
      await controller.start();
      expect(git.collectBranch).toHaveBeenCalledWith("main");
      expect(git.collect).not.toHaveBeenCalled();
      expect(posted.at(-1)).toMatchObject({
        type: "review",
        state: { branch: { name: "feat/x", base: "main" }, stages: [{ header: "Second file first" }, { header: "Other changes" }] },
      });
      expect(planSource.reports).toEqual([{ ok: true, stages: 2 }]);
    });

    it("never commits or discards, but opens files", async () => {
      const { controller, git, host } = setup({ planSource: memorySource(branchPlan) });
      await controller.start();
      await controller.handleMessage({ type: "commit", stageId: "s1", message: "m" });
      await controller.handleMessage({ type: "requestDiscard", hunkId: "h1" });
      await controller.handleMessage({ type: "confirmDiscard", hunkId: "h1" });
      expect(git.stage).not.toHaveBeenCalled();
      expect(git.commit).not.toHaveBeenCalled();
      expect(git.discard).not.toHaveBeenCalled();
      await controller.handleMessage({ type: "openFile", hunkId: "h2" });
      expect(host.openFile).toHaveBeenCalledWith("/repo/b.ts", 7);
    });

    it("reports why a branch can't be reviewed", async () => {
      const planSource = memorySource(branchPlan);
      const { controller, git, posted } = setup({ planSource });
      vi.mocked(git.collectBranch).mockResolvedValue({ ok: false, reason: "main is checked out" });
      await controller.start();
      const problems = [{ field: "base", message: "main is checked out" }];
      expect(planSource.reports).toEqual([{ ok: false, problems }]);
      expect(posted.at(-1)).toEqual({ type: "failed", problems });
    });
  });

  it("opens the file at the first new-side line", async () => {
    const { controller, host } = setup();
    await controller.start();
    await controller.handleMessage({ type: "openFile", hunkId: "h2" });
    expect(host.openFile).toHaveBeenCalledWith("/repo/b.ts", 7);
  });

  it("ignores messages that fail the contract schema", async () => {
    const { controller, posted, git } = setup();
    await controller.start();
    const n = posted.length;
    await controller.handleMessage({ type: "commit" });
    await controller.handleMessage(42);
    expect(posted.length).toBe(n);
    expect(git.stage).not.toHaveBeenCalled();
  });
});

describe("agent handoff", () => {
  it("puts the handoff directory inside the git dir", async () => {
    const repo = tmp();
    await runGitChecked(["init", "-q"], { cwd: repo });
    expect(await handoffDir(repo)).toBe(join(repo, ".git", "diff-boss"));
    rmSync(repo, { recursive: true, force: true });
  });

  it("treats a plan as pending until a result answers it", () => {
    const dir = tmp();
    expect(isPending(dir)).toBe(false);
    writeFileSync(join(dir, PLAN_FILE), goodPlan);
    expect(isPending(dir)).toBe(true);
    writeFileSync(join(dir, RESULT_FILE), "{}");
    expect(isPending(dir)).toBe(false);
    rmSync(dir, { recursive: true, force: true });
  });

  it("finds the work tree a handoff directory belongs to, linked ones included", async () => {
    const repo = tmp();
    const linked = join(tmp(), "linked");
    const run = (args: string[]) => runGitChecked(args, { cwd: repo });
    await run(["init", "-q"]);
    await run(["-c", "user.name=t", "-c", "user.email=t@e.st", "-c", "commit.gpgsign=false", "commit", "-q", "--allow-empty", "-m", "x"]);
    await run(["worktree", "add", "-q", linked]);
    for (const tree of [repo, linked]) {
      const dir = await handoffDir(tree);
      mkdirSync(dir, { recursive: true });
      expect(await repoForHandoffDir(repo, dir)).toBe(tree);
    }
    rmSync(repo, { recursive: true, force: true });
    rmSync(linked, { recursive: true, force: true });
  });

  it("validates the plan file and reports success", async () => {
    const dir = tmp();
    writeFileSync(join(dir, PLAN_FILE), goodPlan);
    const { controller, posted } = setup({ planSource: new FilePlanSource(dir) });
    await controller.start();
    expect(posted.map((m) => m.type)).toEqual(["loading", "review"]);
    expect(JSON.parse(readFileSync(join(dir, RESULT_FILE), "utf8"))).toEqual({ ok: true, stages: 2 });
    rmSync(dir, { recursive: true, force: true });
  });

  it("writes the validator's ✗ lines for the session to fix, then rereads the plan on rerun", async () => {
    const dir = tmp();
    writeFileSync(join(dir, PLAN_FILE), JSON.stringify({ stages: [{ header: "nope", files: {} }] }));
    const { controller, posted } = setup({ planSource: new FilePlanSource(dir) });
    await controller.start();
    expect(posted.at(-1)).toMatchObject({ type: "failed" });
    const failed = JSON.parse(readFileSync(join(dir, RESULT_FILE), "utf8"));
    expect(failed.ok).toBe(false);
    expect(failed.problems[0]).toMatch(/^✗ /);
    writeFileSync(join(dir, PLAN_FILE), goodPlan);
    await controller.handleMessage({ type: "rerun" });
    expect(posted.at(-1)).toMatchObject({ type: "review" });
    rmSync(dir, { recursive: true, force: true });
  });

  it("reports a missing plan as a problem", async () => {
    const dir = tmp();
    const { controller } = setup({ planSource: new FilePlanSource(dir) });
    await controller.start();
    const result = JSON.parse(readFileSync(join(dir, RESULT_FILE), "utf8"));
    expect(result).toMatchObject({ ok: false });
    expect(result.problems[0]).toMatch(/No plan at/);
    rmSync(dir, { recursive: true, force: true });
  });
});
