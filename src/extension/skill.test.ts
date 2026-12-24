import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { claudeConfigDir, syncSkill, type SkillAnswer } from "./skill";

function setup(answer?: SkillAnswer) {
  const claudeDir = mkdtempSync(join(tmpdir(), "db-skill-"));
  const values = new Map<string, unknown>();
  const state = {
    get: (key: string) => values.get(key),
    update: async (key: string, value: unknown) => void values.set(key, value),
  };
  const ask = vi.fn(async () => answer);
  const file = join(claudeDir, "skills", "diff-boss", "SKILL.md");
  const sync = (bundled = "v1") => syncSkill({ claudeDir, bundled, state, ask });
  const write = (text: string) => {
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  };
  return { ask, file, state, sync, write };
}

describe("syncSkill", () => {
  it("adds the skill when the user agrees, then stops asking", async () => {
    const { ask, file, sync } = setup("add");
    expect(await sync()).toBe("added");
    expect(readFileSync(file, "utf8")).toBe("v1");
    expect(await sync()).toBe("unchanged");
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("writes nothing when the prompt is dismissed, and asks again next time", async () => {
    const { ask, file, sync } = setup(undefined);
    await sync();
    expect(await sync()).toBe("unchanged");
    expect(existsSync(file)).toBe(false);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("does not ask again after never", async () => {
    const { ask, file, sync } = setup("never");
    await sync();
    await sync();
    expect(existsSync(file)).toBe(false);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("updates the copy it added", async () => {
    const { ask, file, sync } = setup("add");
    await sync("v1");
    expect(await sync("v2")).toBe("updated");
    expect(readFileSync(file, "utf8")).toBe("v2");
    expect(await sync("v3")).toBe("updated");
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("leaves an edited copy alone", async () => {
    const { file, sync, write } = setup("add");
    await sync("v1");
    write("mine");
    expect(await sync("v2")).toBe("unchanged");
    expect(readFileSync(file, "utf8")).toBe("mine");
  });

  it("leaves a copy it did not add alone", async () => {
    const { ask, file, sync, write } = setup("add");
    write("mine");
    expect(await sync()).toBe("unchanged");
    expect(readFileSync(file, "utf8")).toBe("mine");
    expect(ask).not.toHaveBeenCalled();
  });

  it("keeps a copy written while the prompt was open", async () => {
    const { ask, file, sync, write } = setup();
    ask.mockImplementation(async () => {
      write("other window");
      return "add";
    });
    expect(await sync()).toBe("unchanged");
    expect(readFileSync(file, "utf8")).toBe("other window");
  });

  it("does not ask when Claude Code is not set up", async () => {
    const { ask, state } = setup("add");
    const claudeDir = join(tmpdir(), "db-skill-missing");
    expect(await syncSkill({ claudeDir, bundled: "v1", state, ask })).toBe("unchanged");
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("claudeConfigDir", () => {
  it("follows CLAUDE_CONFIG_DIR", () => {
    expect(claudeConfigDir({ CLAUDE_CONFIG_DIR: "/x" })).toBe("/x");
    expect(claudeConfigDir({})).toMatch(/\.claude$/);
  });
});
