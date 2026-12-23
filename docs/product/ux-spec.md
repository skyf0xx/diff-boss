# diff-boss: experience

Source: `Review view (stages).pdf`.

## Review view

- The title is "Review unstaged changes".
- Stages are listed top to bottom in plan order. Each one starts with its commit header, for example `feat(balance): validate token ids`.
- Under each stage, its hunk cards are listed in plan order. A card shows:
  - the file path, for example `src/balance/validation.ts`,
  - the summary sentence, when the plan gives one,
  - the hunk header and the patch, with added and removed lines,
  - actions: **Stage** and **Discard**, or **✓ Staged** and **Unstage** once staged, plus **Open file ↗** unless the file is deleted. **New file** or **File deleted** heads the patch of a whole-file change, in place of the line number.
- Each stage ends with a **Commit message** field and a **Commit** button. **Commit** is disabled until a hunk of the stage is staged. While another stage has staged hunks, it is disabled with **Commit or unstage the currently staged hunks first.**, where **currently staged** scrolls to that stage.
- The stage being read has a coloured left border and the others are dimmed. It follows the scroll position, from the first stage at the top of the page to the last at the bottom. Clicking or focusing a control moves it to that stage. A page too short to scroll dims nothing until a stage is clicked. High-contrast themes show the border without dimming.

## Flow

1. The agent session writes `plan.json` and opens the repository in VS Code.
2. The extension collects the hunks and validates the plan. On problems, the session fixes the plan and writes it again.
3. The review view opens with the accepted plan.
4. The developer scrolls through the stages, stages hunks (or discards them), reviews each commit message and commits. A stage can be left and returned to.
