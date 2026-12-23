# diff-boss: experience

The developer is deciding whether a change is right and can be committed. The view ranks what it shows by that: the summary, the code, the commit, then where the code is.

## Review view

- The title is "Review unstaged changes".
- Stages are listed top to bottom in plan order. Each one starts with its commit message, for example `feat(balance): validate token ids`, in an editable field.
- Under it, each change shows in plan order:
  - a checkbox, ticked at first, labelled with the summary sentence, or **Include this change** when the plan gives none,
  - the code, with added and removed lines, under a small bar with the file path, the line (or **New file** or **File deleted**), **Discard**, and **Open file ↗** unless the file is deleted.
- Each stage ends with one button: **Commit**, **Commit 2 changes** or **Commit 1 of 2 changes**. It stages and commits the ticked changes, and needs one ticked and a message.
- A committed stage folds to one line. Changes left out of it follow as an open stage. The highlight moves to the next open stage.
- When every stage is committed, the view says **Nothing left to review.**
- The stage being read has a left border in the VS Code gutter colours: added when it only adds lines, deleted when it only removes them, modified when it does both or renames. A new file counts as added and a deleted file as deleted; a deleted file also has its name struck through. No meaning rests on the colour alone: the code and the file label say the same. The stage being read is at full strength and the others are dimmed, with their buttons hidden until hover or focus. It follows the scroll position, from the first stage at the top of the page to the last at the bottom. Clicking or focusing a control moves it to that stage. A page too short to scroll dims nothing until a stage is clicked. High-contrast themes show the border without dimming.

## Flow

1. The agent session writes `plan.json` and opens the repository in VS Code.
2. The extension collects the hunks and validates the plan. On problems, the session fixes the plan and writes it again.
3. The review view opens with the accepted plan.
4. The developer scrolls through the stages, reads each change, unticks or discards what is wrong, and commits. A stage can be left and returned to.
