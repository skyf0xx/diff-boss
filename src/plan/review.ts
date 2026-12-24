import type { ResolvedStage } from "../contract/plan";
import type { Branch, Hunk } from "../contract/hunk";
import type { ReviewHunk, ReviewState } from "../contract/messages";

export class ReviewStateError extends Error {
  override readonly name = "ReviewStateError";
}

/** Builds the initial review state. Hunk numbers count from 1 across all stages. */
export function buildReviewState(
  stages: readonly ResolvedStage[],
  hunks: readonly Hunk[],
  branch?: Branch,
): ReviewState {
  const byId = new Map(hunks.map((h) => [h.id, h]));
  let counter = 0;
  return {
    ...(branch ? { branch } : {}),
    stages: stages.map((stage, i) => {
      const reviewHunks: ReviewHunk[] = stage.hunks.map((ph) => {
        const hunk = byId.get(ph.id);
        if (!hunk) throw new ReviewStateError(`hunk ${ph.id} is not in the input hunks`);
        return {
          id: ph.id,
          number: ++counter,
          file: hunk.file,
          status: hunk.status,
          patch: hunk.patch,
          summary: ph.summary,
          ...(ph.checks ? { checks: ph.checks } : {}),
        };
      });
      return { id: `s${i + 1}`, header: stage.header, hunks: reviewHunks, commitMessage: stage.header, committed: false };
    }),
  };
}
