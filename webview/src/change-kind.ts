import type { ReviewHunk } from "../../src/contract";
import { diffRows } from "./DiffView";

export type ChangeKind = "added" | "removed" | "mixed";

function kindOf(hunk: ReviewHunk): ChangeKind {
  if (hunk.status === "added" || hunk.status === "untracked") return "added";
  if (hunk.status === "deleted") return "removed";
  // A rename, a mode change and a binary patch have no lines to judge by.
  if (hunk.status === "renamed" || !/^@@/m.test(hunk.patch)) return "mixed";
  const kinds = new Set(diffRows(hunk.patch).flatMap((r) => (r.type === "line" && r.kind !== "context" ? [r.kind] : [])));
  return kinds.size === 1 ? [...kinds][0]! : "mixed";
}

/** What the hunks do together: only add, only remove, or both. */
export function changeKind(hunks: readonly ReviewHunk[]): ChangeKind {
  const kinds = new Set(hunks.map(kindOf));
  return kinds.size === 1 ? [...kinds][0]! : "mixed";
}
