import { z } from "zod";

export const STAGE_TYPES = [
  "feat",
  "fix",
  "refactor",
  "perf",
  "test",
  "docs",
  "style",
  "build",
  "ci",
  "chore",
] as const;
export type StageType = (typeof STAGE_TYPES)[number];

export const HEADER_LIMIT = 72;

/**
 * What a planner writes. `files` maps `path` (every hunk of that file not claimed
 * elsewhere) or `path#n` (the file's n-th hunk, from 1) to a summary, which may be empty.
 * `src/plan/sentences.ts` holds the sentence forms a summary and a warning may take.
 * `base` asks for a read-only review of the branch's commits since it left `base`; headers are then plain titles.
 * A summary line `Check 12: …` is a warning shown under line 12 of the new file, and `Check: …` one for the whole change.
 */
export const PlanSchema = z.object({
  base: z.string().regex(/^[^-\s]\S*$/).optional(),
  stages: z.array(
    z.object({
      header: z.string(),
      files: z.record(z.string(), z.string()),
    }),
  ),
});
export type Plan = z.infer<typeof PlanSchema>;

export const CheckSchema = z.object({
  /** Line in the new file; absent when the warning is about the whole change. */
  line: z.number().int().min(1).optional(),
  text: z.string(),
});
export type Check = z.infer<typeof CheckSchema>;

/** A plan resolved to hunk ids, in review order. */
export interface ResolvedStage {
  header: string;
  hunks: { id: string; summary: string; checks?: Check[] }[];
}

export const UNPLANNED_HEADER = "chore: unplanned changes";
export const UNPLANNED_TITLE = "Other changes";
