---
name: diff-boss
description: Open this session's unstaged changes in diff-boss as reviewable conventional-commit stages, planned from this session's own context. Use when you finish a series of code changes in a git repository and would otherwise ask whether to commit them; open the review instead of asking. Also use when the user says "diff boss", "diff-boss this", "diff boss it", "run diff boss" or "open it in diff-boss". Don't use while work is unfinished, or when the user has told you to commit yourself or not to commit.
---

Plan the changes from what you already know, then run the script once. Don't stage, commit or edit code.

Plan: `{"stages":[{"header":"type(scope): description","files":{"path":"summary"}}]}`

- One stage per commit. Types: feat fix refactor perf test docs style build ci chore. Header ≤72 chars, lowercase, imperative; reuse the repo's scopes.
- A `files` key is a repo-relative path (all its hunks not listed elsewhere) or `path#n` (its n-th hunk; count with `git diff -U3 <path> | grep ^@@`, never from memory). Unlisted hunks land in a final `chore: unplanned changes` stage.
- Order: prep (refactor, build, chore) → behaviour → tests → docs → style. Within a stage, definitions before uses; keep a change and its test together.

Unrelated changes go in separate stages. A header that needs "and" is two stages. A hunk can't be split: changes a few lines apart share one, so they share a stage. Only use `path#n` when the count is 2 or more. A plain `path` key repeats its summary on every hunk; use `path#n` when hunks need different ones.

Summary: you are telling a colleague what this change is, not reviewing it. They read the code right below.

- Start with what the change does, in one short phrase under 10 words. That is usually all: "Minor updates to arithmetic."
- Use `""` when the header already says it.
- Never list what the diff shows: edited functions, old and new values, added checks, indentation, formatting, file mode.
- Add a second sentence only for what the diff can't show: a hidden reason or an effect on other code.
- If the change breaks something, add a line `Check 5: what goes wrong`, where 5 is the line in the new file to show it under. Read the number with `grep -n`. Use `Check:` with no number for a deleted file or the whole change. Write a full sentence with a capital letter. One line per fault, joined with `\n`. Only faults you are sure of.
- The summary must make sense on its own. No verdicts ("looks wrong", "this is a bug", "more than a move"), and no "this" or "the second one" without a name.
- Common words, present tense. No task, chat or praise. Backticks for code names; no other markdown.

Wrong: "This looks like a bug: subtract(5, 2) now gives -3."
Right: "Minor updates to arithmetic.\nCheck 6: `subtract` takes its inputs in the wrong order."
Wrong: "`old` now returns undefined, not null, so this is more than a move."
Right: "Moves `old` to its own file.\nCheck 3: `old` returns `undefined` in place of `null`."
Right, with a reason: "Retries failed saves. The server drops the first request after a deploy."

Run it with your plan in place of `PLAN`:

```bash
D="$(git rev-parse --absolute-git-dir)/diff-boss"; mkdir -p "$D"; rm -f "$D/result.json"
cat > "$D/plan.tmp" <<'JSON'
PLAN
JSON
mv "$D/plan.tmp" "$D/plan.json"
code "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"
for i in $(seq 60); do [ -f "$D/result.json" ] && break; sleep 0.5; done; cat "$D/result.json"
```

- `{"ok":true,…}`: tell the user in one line that the review is open to commit from, with the stage headers. Don't also offer to commit.
- `{"ok":false,"problems":[…]}`: fix what each `✗` line names and run again. After three tries, show the problems.
- No output: ask the user to run **Developer: Reload Window** in the repo's window and check it is trusted, then run again.

Use `cursor` in place of `code` in Cursor.
