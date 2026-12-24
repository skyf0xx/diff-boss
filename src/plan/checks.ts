import type { Hunk } from "../contract/hunk";
import type { Check } from "../contract/plan";

const CHECK_RE = /^\s*(?:[-*]\s+)?Check(?:\s+(?:line\s+)?(\d+))?:\s*(\S.*)$/;

/** Takes the `Check:` and `Check 12:` lines out of a summary. */
export function splitChecks(raw: string): { summary: string; checks: Check[] } {
  const checks: Check[] = [];
  const rest = raw.split("\n").filter((line) => {
    const m = CHECK_RE.exec(line);
    if (!m) return true;
    checks.push({ ...(m[1] ? { line: Number(m[1]) } : {}), text: m[2]!.trim() });
    return false;
  });
  return { summary: rest.join("\n").trim(), checks };
}

/** First and last line of the hunk in the new file; undefined when it leaves no lines there. */
export function newLines(hunk: Hunk): [number, number] | undefined {
  const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/m.exec(hunk.patch);
  if (!m) return undefined;
  const count = m[2] === undefined ? 1 : Number(m[2]);
  return count === 0 ? undefined : [Number(m[1]), Number(m[1]) + count - 1];
}

/** The hunk a check belongs to: the one holding its line, or the first when it names none. */
export function hunkForCheck(check: Check, hunks: readonly Hunk[]): Hunk | undefined {
  const { line } = check;
  if (line === undefined) return hunks[0];
  return hunks.find((h) => {
    const range = newLines(h);
    return range && line >= range[0] && line <= range[1];
  });
}
