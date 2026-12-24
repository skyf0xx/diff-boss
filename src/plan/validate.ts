import { HEADER_LIMIT, PlanSchema, STAGE_TYPES, UNPLANNED_HEADER, UNPLANNED_TITLE } from "../contract/plan";
import type { Plan, ResolvedStage } from "../contract/plan";
import type { Hunk, PlanningInput } from "../contract/hunk";
import type { Problem } from "../contract/problem";
import type { ScratchIndex } from "../contract/ports";
import { hunkForCheck, newLines, splitChecks } from "./checks";
import { summaryFault, warningFault } from "./sentences";

export interface ValidationResult {
  stages?: ResolvedStage[];
  problems: Problem[];
}

const HEADER_RE = new RegExp(`^(${STAGE_TYPES.join("|")})(\\([a-z0-9-]+\\))?: \\S`);

/** The branch a plan asks to compare with; undefined for a plan of unstaged changes, or one that doesn't parse. */
export function planBase(rawText: string): string | undefined {
  const parsed = parseJson(rawText);
  return "plan" in parsed ? parsed.plan.base : undefined;
}

export async function validatePlan(
  rawText: string,
  input: PlanningInput,
  scratchIndex: ScratchIndex,
): Promise<ValidationResult> {
  const parsed = parseJson(rawText);
  if ("problem" in parsed) return { problems: [parsed.problem] };

  if (input.hunks.length === 0) {
    return { problems: [{ field: "changes", message: 'nothing is unstaged. To review a whole branch, add "base" with the branch it merges into' }] };
  }

  const isBranch = input.branch !== undefined;
  const problems = [...(isBranch ? checkTitles(parsed.plan) : checkHeaders(parsed.plan)), ...checkSentences(parsed.plan)];
  const resolved = resolve(parsed.plan, input.hunks, isBranch);
  problems.push(...resolved.problems);
  if (problems.length > 0) return { problems };

  // Nothing is committed from a branch review, so its order only has to read well.
  if (isBranch) return { stages: resolved.stages, problems: [] };

  const orderProblems = await checkOrder(resolved.stages, input.hunks, scratchIndex);
  if (orderProblems.length > 0) return { problems: orderProblems };
  return { stages: resolved.stages, problems: [] };
}

function parseJson(rawText: string): { plan: Plan } | { problem: Problem } {
  const fail = (message: string) => ({ problem: { field: "json", message } });
  let value: unknown;
  try {
    value = JSON.parse(rawText.trim());
  } catch (err) {
    return fail(`not valid JSON (${err instanceof Error ? err.message : String(err)})`);
  }
  const result = PlanSchema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue && issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return fail(`expected {"stages":[{"header":"…","files":{"path":"summary"}}]}, wrong at ${where}`);
  }
  return { plan: result.data };
}

function checkHeaders(plan: Plan): Problem[] {
  const problems: Problem[] = [];
  plan.stages.forEach((stage, i) => {
    const field = `stages[${i}].header`;
    if (!HEADER_RE.test(stage.header)) {
      problems.push({ field, message: `${JSON.stringify(stage.header)} isn't type(scope): description, types: ${STAGE_TYPES.join(", ")}` });
    } else if (stage.header.length > HEADER_LIMIT) {
      problems.push({ field, message: `${stage.header.length} characters, the limit is ${HEADER_LIMIT}` });
    }
  });
  return problems;
}

function checkTitles(plan: Plan): Problem[] {
  const problems: Problem[] = [];
  plan.stages.forEach(({ header }, i) => {
    const field = `stages[${i}].header`;
    if (!/^[A-Z0-9]/.test(header)) {
      problems.push({ field, message: `${JSON.stringify(header)} isn't a plain title. Start with a capital letter and leave out the commit type` });
    } else if (header.length > HEADER_LIMIT) {
      problems.push({ field, message: `${header.length} characters, the limit is ${HEADER_LIMIT}` });
    }
  });
  return problems;
}

function checkSentences(plan: Plan): Problem[] {
  const problems: Problem[] = [];
  plan.stages.forEach((stage, i) => {
    for (const [key, raw] of Object.entries(stage.files)) {
      const { summary, checks } = splitChecks(raw);
      const report = (text: string, fault: string | undefined) => {
        if (fault) problems.push({ field: `stages[${i}].files`, message: `${key}: ${JSON.stringify(text)}: ${fault}` });
      };
      if (summary !== "") report(summary, summaryFault(summary));
      for (const { text } of checks) report(text, warningFault(text));
    }
  });
  return problems;
}

const oneHunk = (file: string) => `the file has 1 hunk, which can't be split. List ${file} once, in one stage`;

function outsideChange(line: number, hunks: readonly Hunk[]): string {
  const ranges = hunks.flatMap((h) => {
    const range = newLines(h);
    return range ? [range.join("-")] : [];
  });
  if (ranges.length === 0) return `"Check ${line}:" names a line, but the change leaves none in the file. Write "Check:"`;
  return `"Check ${line}:" is outside the change, which covers lines ${ranges.join(", ")} of the new file`;
}

const KEY_RE = /^(.*)#([1-9]\d*)$/;

/**
 * `path#n` keys claim first wherever they sit, so `a.ts` in one stage and `a.ts#2` in
 * another means hunk 2 goes to the second stage and the rest to the first. Hunks no key
 * claims go to a final unplanned stage.
 */
function resolve(plan: Plan, hunks: readonly Hunk[], isBranch: boolean): { stages: ResolvedStage[]; problems: Problem[] } {
  const byFile = new Map<string, Hunk[]>();
  for (const h of hunks) byFile.set(h.file, [...(byFile.get(h.file) ?? []), h]);

  const problems: Problem[] = [];
  const claimed = new Set<string>();
  const wholeFiles = new Set<string>();

  plan.stages.forEach((stage, i) => {
    for (const key of Object.keys(stage.files)) {
      const field = `stages[${i}].files`;
      const m = KEY_RE.exec(key);
      const file = m ? m[1]! : key;
      const list = byFile.get(file);
      if (!list) {
        problems.push({ field, message: `${key}: ${isBranch ? "the branch doesn't change that file" : "no unstaged changes in that file"}` });
        continue;
      }
      if (!m) {
        if (wholeFiles.has(file)) problems.push({ field, message: list.length === 1 ? `${key} is listed twice: ${oneHunk(file)}` : `${key} is listed twice, use ${key}#n to split it` });
        wholeFiles.add(file);
        continue;
      }
      const hunk = list[Number(m[2]) - 1];
      if (!hunk) problems.push({ field, message: list.length === 1
          ? `${key}: ${oneHunk(file)}`
          : `${key}: the file has ${list.length} hunks` });
      else if (claimed.has(hunk.id)) problems.push({ field, message: `${key} is listed twice` });
      else claimed.add(hunk.id);
    }
  });
  if (problems.length > 0) return { stages: [], problems };

  const stages: ResolvedStage[] = plan.stages.map((stage, i) => {
    const out: ResolvedStage["hunks"] = [];
    for (const [key, raw] of Object.entries(stage.files)) {
      const m = KEY_RE.exec(key);
      const list = byFile.get(m ? m[1]! : key)!;
      const own = m ? [list[Number(m[2]) - 1]!] : list.filter((h) => !claimed.has(h.id));
      const { summary, checks } = splitChecks(raw);
      for (const check of checks) {
        if (own.length > 0 && !hunkForCheck(check, own)) {
          problems.push({ field: `stages[${i}].files`, message: `${key}: ${outsideChange(check.line!, own)}` });
        }
      }
      for (const h of own) {
        claimed.add(h.id);
        const here = checks.filter((c) => hunkForCheck(c, own) === h);
        out.push({ id: h.id, summary, ...(here.length > 0 ? { checks: here } : {}) });
      }
    }
    return { header: stage.header, hunks: out };
  });
  if (problems.length > 0) return { stages: [], problems };

  const rest = hunks.filter((h) => !claimed.has(h.id)).map((h) => ({ id: h.id, summary: "" }));
  if (rest.length > 0) stages.push({ header: isBranch ? UNPLANNED_TITLE : UNPLANNED_HEADER, hunks: rest });
  return { stages: stages.filter((s) => s.hunks.length > 0), problems: [] };
}

async function checkOrder(stages: readonly ResolvedStage[], hunks: readonly Hunk[], scratchIndex: ScratchIndex): Promise<Problem[]> {
  const byId = new Map(hunks.map((h) => [h.id, h]));
  const ordered = stages.flatMap((s) => s.hunks.map((h) => byId.get(h.id)!));
  const results = await scratchIndex.apply(ordered);
  const problems: Problem[] = [];
  ordered.forEach((hunk, i) => {
    const r = results[i];
    if (r?.ok) return;
    const reason = r && !r.ok ? r.reason.trim().split("\n")[0] : "no result";
    problems.push({ field: "order", message: `${hunk.file}: a hunk doesn't apply after the ones before it (${reason})` });
  });
  return problems;
}
