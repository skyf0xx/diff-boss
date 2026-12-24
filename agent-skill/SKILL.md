---
name: diff-boss
description: Open this session's unstaged changes in diff-boss as reviewable conventional-commit stages, planned from this session's own context. Use when you finish a series of code changes in a git repository and would otherwise ask whether to commit them; open the review instead of asking. Also use when the user says "diff-boss this", "diff boss it", "run diff boss" or "open it in diff-boss". Don't use while work is unfinished, or when the user has told you to commit yourself or not to commit.
---

Plan the changes from what you already know, then run the script once. Don't stage, commit or edit code.

Plan: `{"stages":[{"header":"type(scope): description","files":{"path":"summary"}}]}`

- One stage per commit. Types: feat fix refactor perf test docs style build ci chore. Header ≤72 chars, lowercase, imperative; reuse the repo's scopes.
- A `files` key is a repo-relative path (all its hunks not listed elsewhere) or `path#n` (its n-th hunk; count with `git diff -U3 <path> | grep ^@@`, never from memory). Unlisted hunks land in a final `chore: unplanned changes` stage.
- Summary: what the code does differently. One short sentence fits most. `""` for none.
- Order: prep (refactor, build, chore) → behaviour → tests → docs → style. Within a stage, definitions before uses; keep a change and its test together.

A hunk can't be split: changes a few lines apart share one, so they share a stage. Only use `path#n` when the count is 2 or more.

Summary structure, using only the parts the change needs:

1. Purpose: one present-tense sentence with the code as subject.
2. Mechanism, in execution order: each condition gets its own sentence. Name the flag, API or check in backticks, then its effect.
3. Reason: its own sentence, next to its mechanism.
4. Lifetime or scope: when the behaviour starts and ends.

Summary wording:

- Grade-6 English: common words, present tense, exact verbs (rejects, saves, hides).
- Name the behaviour that happens: "hides the balance", not "shows no balance".
- No tacked-on "so", "which means" or "ensuring". A reason the code shows gets its own sentence.
- Leave out the task, the chat, praise, and anything the file name or header already says.
- Backticks for code names; no other markdown.
- Wrong: "Added a check to `divide`, ensuring robust handling." Right: "`divide` throws an error on a zero divisor."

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
