# diff-boss: PRD (compressed)

diff-boss is a VS Code extension. The agent session that wrote a set of unstaged changes plans them as conventional-commit stages in reading order, with a short summary of each change. diff-boss checks the plan and the developer commits it stage by stage from inside the editor. When nothing is uncommitted on a feature branch, the session plans the whole branch as a read-only walkthrough instead.

## §3 Glossary

| Term | Meaning |
| --- | --- |
| **Hunk** | One change from `git diff`, unstaged or on the branch under review: `{ id, file, status, header, patch }`. `status` is `modified`, `added`, `deleted`, `renamed` or `untracked`. |
| **Plan** | `{ base?, stages: [{ header, files }] }`, written by the agent session to `<git-dir>/diff-boss/plan.json`. |
| **Stage** | One conventional commit: a `type(scope): description` header and the files or hunks it claims. In a branch review, one step in understanding the branch, with a plain title. |
| **Branch review** | A read-only review of what a branch changed since it left `base`. |
| **File key** | A key in a stage's `files`. `path` claims every hunk of the file not claimed elsewhere; `path#n` claims the file's n-th hunk. Its value is the summary, which may be empty and may be followed by `Check` lines. |
| **Problem** | One validator finding, printed as `✗ <field>: <what to change>`. |
| **Review session** | One run over a working tree: the hunks collected, the accepted plan, and which stages are committed. |

## §4 Features

### F1. Collect unstaged hunks

**Consequences (testable)**
- Modified, added, deleted, renamed and untracked files each produce hunks with the matching `status`.
- Each hunk has an id that stays the same between two reads of an unchanged working tree.
- Changes that are already staged are not reported as hunks.

### F2. Resolve and validate the plan

**Consequences (testable)**
- Output that is not `{ stages: [{ header, files }] }` fails with `✗ json: …`.
- A header that is not `type(scope): description` with a known type, or is over 72 characters, fails with `✗ stages[i].header: …`.
- A key naming a file with no unstaged changes, a hunk number past the file's last hunk, a hunk listed twice or a whole file listed twice fails with `✗ stages[i].files: …`.
- `path#n` keys claim their hunk first; a `path` key then takes the file's remaining hunks.
- Hunks no key claims go to a final `chore: unplanned changes` stage. A stage left with no hunks is dropped.
- The order check applies the hunks in plan order to a scratch copy of the index. A hunk that does not apply fails with `✗ order:`, and the real index is left unchanged.
- A summary line `Check n: …` becomes a warning on line n of the new file, in the hunk that holds it. A line outside the hunks its key claims fails with `✗ stages[i].files: …`. `Check: …` belongs to the first of those hunks.
- A summary or warning that is not one sentence in an allowed form fails with `✗ stages[i].files: …`, which quotes the sentence and says what to change. `src/plan/sentences.ts` defines the forms.

### F3. Show the review view

**Consequences (testable)**
- Each stage shows its header, with its hunks below in plan order.
- Each hunk card shows the file path, its summary when there is one, and the patch.
- "Open file" opens the hunk's file at the hunk's first line.
- A list of the files marks each one once all its changes are committed.
- Scrolling highlights the stage being read and dims the others.

### F4. Commit and discard from the plan

**Consequences (testable)**
- "Commit" stages exactly the hunks of the stage and creates one commit from them.
- "Commit" is refused, and nothing is staged, while the index already holds changes.
- When the commit fails, the index is left as it was.
- "Discard" removes that hunk's change from the working tree after the developer confirms.
- The stage's commit message is pre-filled with its header and can be edited.
- Any stage can be committed, in any order.

### F5. Launch from an agent session

**Consequences (testable)**
- The session opens the review when it finishes a series of changes, in place of asking whether to commit, or when the developer asks for it. It doesn't when the developer has told it to commit, or not to.
- The extension contributes no commands or settings and starts with the editor.
- A window whose folder holds the repository notices a new `plan.json`, validates it, opens the review and writes `result.json`: `{ ok: true, stages }` or `{ ok: false, problems }`.
- A path outside the open workspace folders is refused with a message.
- A launch while a review of the same repository is open rereads the plan in that view.

### F6. Review a branch

**Consequences (testable)**
- A plan with `base` shows the net change from the merge base of `base` and `HEAD`, in plan order whatever the commit order.
- It fails with `✗ base: …` on `main` or `master`, with uncommitted changes, when `base` is unknown or shares no history with the branch, and when the branch changes nothing.
- A plan without `base` fails with `✗ changes: …` when nothing is unstaged.
- A header that starts with no capital letter or digit, or is over 72 characters, fails with `✗ stages[i].header: …`. File keys, summaries and `Check` lines follow F2. There is no order check.
- Hunks no key claims go to a final "Other changes" stage.
- The view has no commit messages, **Commit** or **Discard**, and the host ignores those messages.
