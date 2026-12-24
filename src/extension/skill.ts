import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

export type SkillAnswer = "add" | "never" | undefined;
export type SkillResult = "added" | "updated" | "unchanged";

export interface SkillDeps {
  claudeDir: string;
  bundled: string;
  state: { get(key: string): unknown; update(key: string, value: unknown): PromiseLike<void> };
  ask(): PromiseLike<SkillAnswer>;
}

const HASH_KEY = "skill.hash";
const NEVER_KEY = "skill.never";

const hash = (text: string) => createHash("sha256").update(text).digest("hex");

export function claudeConfigDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
}

async function readIfPresent(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }
}

/** Adds the Claude Code skill once the user agrees. A copy the user wrote or edited is never replaced. */
export async function syncSkill({ claudeDir, bundled, state, ask }: SkillDeps): Promise<SkillResult> {
  if (!existsSync(claudeDir)) return "unchanged";
  const dir = join(claudeDir, "skills", "diff-boss");
  const file = join(dir, "SKILL.md");

  const current = await readIfPresent(file);
  if (current !== undefined) {
    if (current === bundled || hash(current) !== state.get(HASH_KEY)) return "unchanged";
    await writeFile(file, bundled);
    await state.update(HASH_KEY, hash(bundled));
    return "updated";
  }

  if (state.get(NEVER_KEY)) return "unchanged";
  const answer = await ask();
  if (answer === "never") await state.update(NEVER_KEY, true);
  if (answer !== "add") return "unchanged";

  await mkdir(dir, { recursive: true });
  try {
    await writeFile(file, bundled, { flag: "wx" });
  } catch (err) {
    // Another window asked too and added it first.
    if ((err as NodeJS.ErrnoException).code === "EEXIST") return "unchanged";
    throw err;
  }
  await state.update(HASH_KEY, hash(bundled));
  return "added";
}
