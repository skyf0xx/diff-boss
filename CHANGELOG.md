# Changelog

## 0.4.0

- With nothing uncommitted on a branch other than `main` or `master`, "diff boss" shows the whole branch in reading order, with summaries and warnings and nothing to commit or discard.
- A plan is rejected when nothing is unstaged and it names no `base`.

## 0.3.2

- Summaries and warnings are each one sentence in a fixed form, such as "Adds discount codes to checkout." and "Checkout will fail if the code is empty." A plan with any other wording is rejected.
- Bullets and numbered steps in summaries are gone.

## 0.3.1

- The extension offers to add its skill to Claude Code, and keeps the copy it added up to date. A copy you edited is left alone.
- Saying "diff boss" starts a review.
- The extension is named "Diff Boss: AI Code Review for Claude Code", and its Marketplace page is shorter and has a screenshot.

## 0.3.0

- The checkbox on each change is gone. **Commit** commits the whole stage and keeps its label. A change with no summary shows only its code, and a summary has an info icon.
- The "Hard to read" marker is gone.
- The skill counts hunks the way the extension does, so `path#n` keys no longer point past a file's last hunk. The error for a one-hunk file says to list the file once.
- The bar beside the stage being read slides to the next stage, and the dimming fades with it. Both respect reduced motion.
- Summaries can hold bullets (`- `) and numbered steps (`1. `). The skill asks for a short phrase per change, a reason only when the diff doesn't show it, and a "Check" line when the change breaks something.
- `Check 5: …` in a summary shows as an amber note under line 5 of the code. `Check: …` shows above the code. A line outside the change is rejected.
- The agent session opens the review when it finishes a series of changes, in place of asking whether to commit. "diff-boss this" still works.
- diff-boss watches for `plan.json` in the repositories open in each window. The `vscode://` link is gone, so a review can't land in the wrong window. The extension starts with the editor.
- **Commit** stages and commits a stage in one click. **Stage** and **Unstage** are gone. Stages can be committed in any order.
- **Commit** is refused while something else is staged, and a failed commit unstages its changes.
- The files of the review are listed on the left and ticked as their changes are committed. New files are named in green and deleted ones in red.
- **Skip** is gone. The stage being read is highlighted as you scroll and the others are dimmed. Its left bar is green when it only adds, red when it only removes and blue for both.
- New and deleted files are headed **New file** and **File deleted**. Deleted files have no **Open file**.
- Backticked names in summaries show as code.
- The commit message shows once, as the editable title of its stage. The summary comes before the code, and the file name moves into a bar above the code. A committed stage folds to one line.

## 0.2.0

- The agent session is the only planner. The Claude Agent SDK provider, its settings and the `diffBoss.review` command are gone; the extension activates only on its URI.
- One link, `vscode://diff-boss.diff-boss/review?path=<repo>`, replaces `/prepare` and `/review-plan`. There is no hunk index.
- The plan is `{ stages: [{ header, files }] }`. A `files` key is a path, which claims the file's remaining hunks, or `path#n`, which claims one hunk; the value is the summary. Unclaimed hunks go to a final `chore: unplanned changes` stage.
- Summaries are optional and no longer limited in length. `needs`, "Needs hunk n" labels and the discard dependents warning are removed.
- The planning skill and its references no longer ship in the extension; `agent-skill/SKILL.md` holds the few rules a session needs.

## 0.1.0

- Diff view with old and new line numbers, a coloured change bar in place of `+`/`-`, changed-word highlights and syntax colouring.
- Agent handoff: `vscode://diff-boss.diff-boss/prepare?path=<repo>` writes a hunk index, the agent session writes the plan, and `vscode://diff-boss.diff-boss/review-plan?path=<repo>` validates it and opens the review with no provider call. `agent-skill/SKILL.md` is the Claude Code skill that runs it.

## 0.0.0 (unreleased)

- Collects unstaged Git hunks (modified, added, deleted, renamed and untracked files) with ids that stay the same while the working tree is unchanged.
- Asks a provider for a plan of conventional-commit stages in reading order, with one plain sentence per hunk.
- Validates every plan (hunk coverage, stage headers, summary length, `needs` order, and a scratch-index apply check) and sends the problems back to the provider, up to `diffBoss.maxAttempts` times.
- A summary above reading grade 8 no longer rejects the plan; its card shows a "Hard to read" marker instead.
- Claude Agent SDK provider that uses the local Claude Code login. No API key.
- Provider registry, so a second provider can be added without touching the validator, Git or the review view.
- Review view with stages, hunk cards, "Needs hunk n" labels, Stage, Unstage, Discard (with a dependents warning), Open file, an editable commit message, Commit and Skip.
- "Files changed since this plan was made" banner with Rerun review when the working tree drifts.
- Command `diff-boss: Review unstaged changes` and the `vscode://diff-boss.diff-boss/review?path=<repo>` URI handler.
- Settings `diffBoss.provider`, `diffBoss.model` and `diffBoss.maxAttempts`.
- `pnpm smoke:live` live check and `pnpm package` to build a `.vsix`.
