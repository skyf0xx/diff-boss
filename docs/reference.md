# Reference

## Requirements

- VS Code 1.90 or later.
- `git` on your PATH, and the `code` command ([Shell Command: Install 'code' command in PATH](https://code.visualstudio.com/docs/setup/mac)).
- An agent that can run shell commands, such as Claude Code.

## Install the skill

The extension offers to add the skill to Claude Code when `~/.claude` exists, and updates the copy it added. It leaves a copy you wrote or edited alone. To add it by hand:

```sh
mkdir -p ~/.claude/skills/diff-boss
curl -fsSL https://raw.githubusercontent.com/skyf0xx/diff-boss/main/agent-skill/SKILL.md -o ~/.claude/skills/diff-boss/SKILL.md
```

## Start a review

When a Claude Code session finishes a series of changes, it opens the review where it would otherwise ask whether to commit. You can also say "diff-boss this" at any time. If you tell the session to commit the changes itself, it does that instead.

Claude decides when to use a skill from its description, so it can miss the moment. To make it more reliable, add this to your `~/.claude/CLAUDE.md` or a project's `CLAUDE.md`:

```md
When you finish a series of code changes, run the `diff-boss` skill instead of asking whether to commit.
```

The session writes its plan to `.git/diff-boss/plan.json` and opens the repository in VS Code.

The window holding the repository notices the plan, validates it, opens the review and writes `.git/diff-boss/result.json`: `{ "ok": true, "stages": n }`, or `{ "ok": false, "problems": [...] }` with one `✗` line per problem for the session to fix.

The plan:

```json
{"stages":[
  {"header":"feat(send): show a price chart","files":{
    "src/chart.ts":"Send now draws the 30-day price.",
    "src/send.tsx#2":"Moves the chart under the amount field."
  }}
]}
```

- A `path` key claims every hunk of that file that no other key claims. A `path#n` key claims the file's n-th hunk.
- The value is the hunk's summary. It may be empty. A line `Check 5: …` after it is a warning shown in the code under line 5 of the new file; `Check: …` shows above the code. A line number outside the change is a problem.
- A summary is one sentence: "Verb object.", "Verb object to purpose." or "Object now effect."
- A warning is one sentence: "Object will effect.", "Object will effect if cause." or "Object will effect without missing thing."
- Both have up to 14 words in the active voice, with no commas, dashes, colons, semicolons or brackets outside backticks and no joining words such as "so" or "because". Any other wording is a problem.
- Hunks no key claims go to a final `chore: unplanned changes` stage.

## Review a branch

With nothing uncommitted on a branch other than `main` or `master`, "diff boss" opens the whole branch to read. The changes are the net result of all its commits since it left the branch it merges into, in the order that is easiest to follow, with the same summaries and warnings. There is nothing to commit or discard.

The plan names the branch to compare with, and its headers are plain titles:

```json
{"base":"origin/main","stages":[
  {"header":"Price history","files":{"src/prices.ts":"Loads 30 days of prices."}}
]}
```

Changes no key claims go to a final "Other changes" stage.

## The review view

- Each stage starts with its commit message, which you can edit. Below it, each change shows its summary beside an info icon, when there is one, then the code. The file name and line sit above the code; names in backticks show as code. A new or deleted file says so, and a deleted one has its name struck through.
- A warning from the session shows in amber under the line it is about.
- **Commit** stages and commits every change of the stage. Stages can be committed in any order, and a committed stage folds to one line.
- **Commit** is refused while something else is already staged, so nothing joins the commit by surprise. If the commit fails, for example on a hook, the changes are unstaged again.
- **Discard** removes a change from the working tree after you confirm. **Open file** opens the file at the change; a deleted file has no such button.
- The stage you are reading is highlighted as you scroll, with a bar on its left in the colours of the VS Code gutter: green when it only adds, red when it only removes, blue when it does both. The bar slides to the next stage as the highlight moves. The other stages stay dimmed with their buttons hidden; clicking one highlights it too.
- The files are listed on the left, each ticked once all its changes are committed. A file with several changes shows a dot for each. Click a file to go to its next change. When the review touches one file, its commits are listed instead. The list is hidden in a narrow panel.
- If a file changes after the plan was made, actions are refused and the view shows **Files changed since this plan was made** with **Rerun review**, which rereads the plan.

Staged changes are not reviewed.
