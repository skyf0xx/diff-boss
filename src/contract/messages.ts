import { z } from "zod";
import { BranchSchema, HunkStatusSchema } from "./hunk";
import { CheckSchema } from "./plan";
import { ProblemSchema } from "./problem";

export const ReviewHunkSchema = z.object({
  id: z.string(),
  /** 1-based position in the whole plan, across stages. */
  number: z.number().int().min(1),
  file: z.string(),
  status: HunkStatusSchema,
  patch: z.string(),
  summary: z.string(),
  checks: z.array(CheckSchema).optional(),
});
export type ReviewHunk = z.infer<typeof ReviewHunkSchema>;

export const ReviewStageSchema = z.object({
  id: z.string().min(1),
  /** Rendered `type(scope): description`. */
  header: z.string(),
  hunks: z.array(ReviewHunkSchema),
  /** Pre-filled commit message; the developer may edit it. */
  commitMessage: z.string(),
  committed: z.boolean(),
});
export type ReviewStage = z.infer<typeof ReviewStageSchema>;

export const ReviewStateSchema = z.object({
  /** Set for a read-only review of a branch: nothing can be committed or discarded. */
  branch: BranchSchema.optional(),
  stages: z.array(ReviewStageSchema),
});
export type ReviewState = z.infer<typeof ReviewStateSchema>;

export const HostToWebviewSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("loading") }),
  z.object({ type: z.literal("failed"), problems: z.array(ProblemSchema) }),
  z.object({ type: z.literal("review"), state: ReviewStateSchema }),
  /** Working tree drifted: actions are refused until a rerun completes. */
  z.object({ type: z.literal("stale") }),
  z.object({ type: z.literal("confirmDiscard"), hunkId: z.string() }),
]);
export type HostToWebview = z.infer<typeof HostToWebviewSchema>;

export const WebviewToHostSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("requestDiscard"), hunkId: z.string() }),
  z.object({ type: z.literal("confirmDiscard"), hunkId: z.string() }),
  z.object({ type: z.literal("openFile"), hunkId: z.string() }),
  z.object({
    type: z.literal("commit"),
    stageId: z.string(),
    message: z.string(),
  }),
  /** Collects the hunks again and rereads the plan. */
  z.object({ type: z.literal("rerun") }),
]);
export type WebviewToHost = z.infer<typeof WebviewToHostSchema>;

export const STALE_MESSAGE = "Files changed since this plan was made";
