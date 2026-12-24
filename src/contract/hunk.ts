import { z } from "zod";

export const HUNK_STATUSES = ["modified", "added", "deleted", "renamed", "untracked"] as const;

export const HunkStatusSchema = z.enum(HUNK_STATUSES);
export type HunkStatus = z.infer<typeof HunkStatusSchema>;

export const HunkSchema = z.object({
  id: z.string().min(1),
  file: z.string().min(1),
  status: HunkStatusSchema,
  header: z.string(),
  patch: z.string(),
});
export type Hunk = z.infer<typeof HunkSchema>;

/** A branch under review and the branch it is compared with. */
export const BranchSchema = z.object({
  name: z.string(),
  base: z.string(),
});
export type Branch = z.infer<typeof BranchSchema>;

export const PlanningInputSchema = z.object({
  hunks: z.array(HunkSchema),
  /** Set when the hunks are a branch's committed changes instead of the unstaged ones. */
  branch: BranchSchema.optional(),
  context: z.record(z.string(), z.string()).optional(),
  recentCommits: z.array(z.string()),
});
export type PlanningInput = z.infer<typeof PlanningInputSchema>;
