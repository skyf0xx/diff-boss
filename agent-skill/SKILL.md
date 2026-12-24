---
name: diff-boss
description: Open this session's unstaged changes in diff-boss as reviewable conventional-commit stages, planned from this session's own context. With nothing uncommitted on a feature branch, open the whole branch as a read-only walkthrough instead. Use when you finish a series of code changes in a git repository and would otherwise ask whether to commit them; open the review instead of asking. Also use when the user says "diff boss", "diff-boss this", "diff boss it", "run diff boss" or "open it in diff-boss", or asks to be walked through a branch. Don't use while work is unfinished, or when the user has told you to commit yourself or not to commit.
---

Plan the changes from what you already know, then run the script once. Don't stage, commit or edit code.

Plan: `{"stages":[{"header":"type(scope): description","files":{"path":"summary"}}]}`

- One stage per commit. Types: feat fix refactor perf test docs style build ci chore. Header ≤72 chars, lowercase, imperative; reuse the repo's scopes.
- A `files` key is a repo-relative path (all its hunks not listed elsewhere) or `path#n` (its n-th hunk; count with `git diff -U3 <path> | grep ^@@`, never from memory). Unlisted hunks land in a final `chore: unplanned changes` stage.
- Order: prep (refactor, build, chore) → behaviour → tests → docs → style. Within a stage, definitions before uses; keep a change and its test together.

Unrelated changes go in separate stages. A header that needs "and" is two stages. A hunk can't be split: changes a few lines apart share one, so they share a stage. Only use `path#n` when the count is 2 or more. A plain `path` key repeats its summary on every hunk; use `path#n` when hunks need different ones.

## Clean tree

If `git status --short` prints nothing, review the branch: `{"base":"BASE","stages":[…]}`, where `BASE` is the branch it merges into, `origin/main` if that exists. On main or master, say there is nothing to review and stop. Read `git diff BASE...HEAD` first. The rules above change:

- A stage is a step in understanding, not a commit. Its header is a plain title such as `Discount rules`: ≤72 chars, capital first, no commit type.
- Order for a reader new to the change, ignoring commit order: the idea the rest depends on, what builds on it, where it is used, then mechanical changes. Keep tests with what they test.
- Count hunks with `git diff -U3 BASE...HEAD -- <path> | grep ^@@`.

## Sentences

Each value is one sentence about the change, or `""` when the header already says it. diff-boss rejects any other form.

| Form | Example |
| --- | --- |
| Verb object. | Adds discount codes to checkout. |
| Verb object to purpose. | Retries failed saves to survive deploys. |
| Object now effect. | Checkout now accepts discount codes. |

If the change breaks something, add a line `Check 5: warning` after a `\n`, where 5 is the line in the new file to show it under. Read the number with `grep -n`. Use `Check:` with no number for a deleted file or the whole change. One line per fault, only faults you are sure of, and no fixes.

| Form | Example |
| --- | --- |
| Object will effect. | `subtract` will return a negative number. |
| Object will effect if cause. | Checkout will fail if the code is empty. |
| Object will effect without missing thing. | The line will render as a table row without a blank line above. |

- Up to 14 words, active voice. No commas, dashes, colons, semicolons or brackets, and no "so", "because" or "which".
- Say what the change does, not what the diff shows: no edited functions, old and new values, or formatting.
- Name the thing: no "this" or "it". Common words. Backticks for code names; no other markdown.

## Run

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

- `{"ok":true,…}`: tell the user in one line that the review is open to commit from, with the stage headers. Don't also offer to commit. For a branch, say it is open to read.
- `{"ok":false,"problems":[…]}`: fix what each `✗` line names and run again. After three tries, show the problems.
- No output: ask the user to run **Developer: Reload Window** in the repo's window and check it is trusted, then run again.

Use `cursor` in place of `code` in Cursor.
