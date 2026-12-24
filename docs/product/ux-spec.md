# diff-boss: experience

The developer is deciding whether a change is right and can be committed. The view ranks what it shows by that: the summary, the code, the commit, then where the code is.

## Review view

- The title is "Review unstaged changes".
- Stages are listed top to bottom in plan order. Each one starts with its commit message, for example `feat(balance): validate token ids`, in an editable field.
- Under it, each change shows in plan order:
  - the summary (one short sentence in a fixed form), beside an info icon. With no summary, the code comes first,
  - the code, with added and removed lines, under a small bar with the file path, the line (or **New file** or **File deleted**), **Discard**, and **Open file ↗** unless the file is deleted. Something the change breaks is told in an amber note with a warning icon, under its line, which is tinted. A note about the whole change sits above the code. Amber is used for warnings only, and the summary never repeats the note.
- Each stage ends with one **Commit** button. It stages and commits every change of the stage, and needs a message.
- A committed stage folds to one line. The highlight moves to the next open stage.
- A column on the left lists the files in the order the plan reaches them, so the developer sees at a glance what the change touches.
  - Names have no folders, except where two files share a name. A new file's name is in the theme's git colour for untracked files; a deleted file's is in the colour for deleted files and struck through. An edited file's name keeps the text colour, and a committed file's name is grey whatever its kind. The tooltip gives the full path and says when the file is new or deleted.
  - A ring marks a file to do, a filled dot one in the stage being read, in the colour the stage's left border would have for that file's changes alone, and a tick one whose changes are all committed. A file with several changes adds a dot per change, or a count above six.
  - Clicking a file goes to its next open change, or to its commit when it is done.
  - A review of one file lists its commits under the file name. A review of one file and one commit has no column, and neither does a panel under 44rem wide.
- When every stage is committed, the view says **Nothing left to review.**
- The stage being read has a left border in the VS Code gutter colours: added when it only adds lines, deleted when it only removes them, modified when it does both or renames. A new file counts as added and a deleted file as deleted; a deleted file also has its name struck through. No meaning rests on the colour alone: the code and the file label say the same. The stage being read is at full strength and the others are dimmed, with their buttons hidden until hover or focus. It follows the scroll position, from the first stage at the top of the page to the last at the bottom. Clicking or focusing a control moves it to that stage. A page too short to scroll dims nothing until a stage is clicked. When the highlight moves, the border slides to the new stage and changes colour on the way, while the stages and the file list fade. With reduced motion on, it changes at once. High-contrast themes show the border without dimming.

## Branch review

The developer is learning what a branch does. The view is the review view, with these differences:

- The title is "Review" and the branch name, with the base it is compared with below.
- Each stage starts with a plain title in place of the commit message. There is no **Commit** or **Discard**; **Open file ↗** stays.
- The file list shows no ticks and no dots for progress. A one-file review lists the stage titles.

## Flow

1. The agent session writes `plan.json` and opens the repository in VS Code.
2. The extension collects the hunks and validates the plan. On problems, the session fixes the plan and writes it again.
3. The review view opens with the accepted plan.
4. The developer scrolls through the stages, reads each change, discards what is wrong, and commits. A stage can be left and returned to.
