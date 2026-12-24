import type { ReviewHunk, ReviewStage } from "../../src/contract";

export interface FileProgress {
  path: string;
  /** The file name, with as many folders as it takes to tell it from the others. */
  label: string;
  kind: "new" | "deleted" | "edited";
  total: number;
  done: number;
  stageIds: string[];
  /** Where to go for this file: its first open hunk, or its first one when all are committed. */
  target: { stageId: string; hunkId: string };
}

/** The shortest endings of the paths that are all different. */
export function shortNames(paths: readonly string[]): string[] {
  const parts = paths.map((p) => p.split("/"));
  const ending = (p: string[], depth: number) => p.slice(-depth).join("/");
  return parts.map((own, i) => {
    for (let depth = 1; depth < own.length; depth++) {
      const name = ending(own, depth);
      if (parts.every((other, j) => j === i || ending(other, depth) !== name)) return name;
    }
    return own.join("/");
  });
}

function fileKind(statuses: readonly ReviewHunk["status"][]): FileProgress["kind"] {
  if (statuses.includes("deleted")) return "deleted";
  return statuses.some((s) => s === "added" || s === "untracked") ? "new" : "edited";
}

/** One entry per file, in the order the plan first reaches it. */
export function fileProgress(stages: readonly ReviewStage[]): FileProgress[] {
  const hunks = stages
    .flatMap((stage) => stage.hunks.map((hunk) => ({ stage, hunk })))
    .sort((a, b) => a.hunk.number - b.hunk.number);
  const byPath = new Map<string, typeof hunks>();
  for (const h of hunks) byPath.set(h.hunk.file, [...(byPath.get(h.hunk.file) ?? []), h]);
  const names = shortNames([...byPath.keys()]);
  return [...byPath].map(([path, own], i) => {
    const next = own.find((h) => !h.stage.committed) ?? own[0]!;
    return {
      path,
      label: names[i]!,
      kind: fileKind(own.map((h) => h.hunk.status)),
      total: own.length,
      done: own.filter((h) => h.stage.committed).length,
      stageIds: [...new Set(own.map((h) => h.stage.id))],
      target: { stageId: next.stage.id, hunkId: next.hunk.id },
    };
  });
}

/** `fix(math): reject zero` as `Reject zero`. */
export function shortHeader(header: string): string {
  const text = header.replace(/^[a-z]+(\([^)]*\))?!?:\s*/i, "") || header;
  return text[0]!.toUpperCase() + text.slice(1);
}
