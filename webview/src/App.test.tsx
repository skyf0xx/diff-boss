import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HostToWebview, ReviewState, WebviewToHost } from "../../src/contract";
import { App } from "./App";

const PATCH = [
  "diff --git a/src/balance/validation.ts b/src/balance/validation.ts",
  "--- a/src/balance/validation.ts",
  "+++ b/src/balance/validation.ts",
  "@@ -1,2 +1,2 @@",
  " keep",
  "-old",
  "+new",
  "",
].join("\n");

function hunk(n: number, over: Record<string, unknown> = {}) {
  return {
    id: `h${n}`,
    number: n,
    file: `src/file${n}.ts`,
    status: "modified" as const,
    patch: PATCH,
    summary: `Summary ${n}.`,
    ...over,
  };
}

function state(over: Partial<ReviewState> = {}): ReviewState {
  return {
    stages: [
      {
        id: "s1",
        header: "feat(balance): validate token ids",
        commitMessage: "feat(balance): validate token ids",
        committed: false,
        hunks: [hunk(1), hunk(2)],
      },
      {
        id: "s2",
        header: "fix(ui): align labels",
        commitMessage: "fix(ui): align labels",
        committed: false,
        hunks: [hunk(3, { summary: "" })],
      },
    ],
    ...over,
  };
}

let sent: WebviewToHost[];
const api = { postMessage: (m: WebviewToHost) => void sent.push(m) };

function host(data: unknown) {
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data }));
  });
}
function review(s: ReviewState = state()) {
  host({ type: "review", state: s } satisfies HostToWebview);
}
function card(n: number, file = `src/file${n}.ts`) {
  return screen.getByRole("article", { name: `Hunk ${n}: ${file}` });
}

function commitButton(stage: number) {
  return within(screen.getAllByRole("region")[stage]!).getByRole("button", { name: /^Commit/ });
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  sent = [];
  render(<App api={api} />);
});
afterEach(cleanup);

describe("startup", () => {
  it("sends ready on mount and shows the title", () => {
    expect(sent).toEqual([{ type: "ready" }]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Review unstaged changes");
  });

  it("ignores invalid messages", () => {
    host({ type: "nonsense" });
    host("hello");
    host(null);
    host({ type: "confirmDiscard" });
    expect(screen.getByRole("status").textContent).toContain("Collecting");
  });
});

describe("file headings", () => {
  it.each([
    ["deleted", "File deleted"],
    ["added", "New file"],
    ["untracked", "New file"],
    ["modified", "Line 1"],
  ])("heads a %s file with %s", (status, heading) => {
    const s = state();
    s.stages[0]!.hunks[0] = { ...s.stages[0]!.hunks[0]!, status: status as "modified" };
    review(s);
    expect(within(card(1)).getByText(heading)).toBeTruthy();
    expect(within(card(1)).queryByText(status)).toBeNull();
    expect(within(card(1)).getByText("src/file1.ts").tagName).toBe(status === "deleted" ? "DEL" : "SPAN");
  });
});

describe("summary", () => {
  it("shows backticked names as code", () => {
    const s = state();
    s.stages[0]!.hunks[0] = { ...s.stages[0]!.hunks[0]!, summary: "`divide` rejects zero." };
    review(s);
    const summary = card(1).querySelector(".card-summary")!;
    expect(summary.textContent).toBe("divide rejects zero.");
    expect(summary.querySelector("code")!.textContent).toBe("divide");
  });
});

describe("checks", () => {
  it("puts a check under its line, and one with no line above the code", () => {
    const s = state();
    s.stages[0]!.hunks[0] = { ...s.stages[0]!.hunks[0]!, checks: [{ line: 2, text: "`new` breaks." }, { text: "Whole change." }] };
    review(s);
    const [whole, onLine] = within(card(1)).getAllByRole("note");
    expect(whole!.textContent).toBe("Check: Whole change.");
    expect(whole!.nextElementSibling!.textContent).toContain("keep");
    expect(onLine!.textContent).toBe("Check: new breaks.");
    expect(onLine!.previousElementSibling!.textContent).toContain("added: new");
    expect(card(1).querySelectorAll(".diff-checked")).toHaveLength(1);
    expect(within(card(2)).queryByRole("note")).toBeNull();
  });
});

describe("states", () => {
  it("lists failed problems and reruns", async () => {
    host({ type: "failed", problems: [{ field: "order", message: "hunk h1 does not apply" }] });
    expect(screen.getByText("✗ order: hunk h1 does not apply")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Rerun review" }));
    expect(sent.at(-1)).toEqual({ type: "rerun" });
  });
});

describe("review state", () => {
  it("renders stages with one editable message, the summaries and the code", () => {
    review();
    const fields = screen.getAllByLabelText("Commit message") as HTMLInputElement[];
    expect(fields.map((f) => f.value)).toEqual(["feat(balance): validate token ids", "fix(ui): align labels"]);
    expect(screen.queryByText("feat(balance): validate token ids")).toBeNull();
    const c1 = card(1);
    expect(within(c1).getByText("Summary 1.").closest(".card-summary")!.querySelector(".icon-info")).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(within(c1).getByText("src/file1.ts")).toBeTruthy();
    expect(within(c1).getByText("Line 1")).toBeTruthy();
    expect(within(c1).queryByText(/diff --git/)).toBeNull();
    expect(within(c1).queryByText(/^[+-]/)).toBeNull();
    expect(within(c1).getByText("new").closest(".diff-line")?.className).toContain("diff-added");
    expect(within(c1).getByText("old").closest(".diff-line")?.className).toContain("diff-removed");
    expect(within(c1).getByText("keep", { exact: false }).closest(".diff-line")?.className).toContain("diff-context");
    expect(within(c1).getByRole("button", { name: "Discard" })).toBeTruthy();
    expect(within(c1).getByRole("button", { name: "Open file ↗" })).toBeTruthy();
    expect(card(3).querySelector(".card-summary")).toBeNull();
    expect(commitButton(0).textContent).toBe("Commit");
    expect(commitButton(1).textContent).toBe("Commit");
  });

  it("folds a committed stage to one line", () => {
    const s = state();
    s.stages[0]!.committed = true;
    s.stages[0]!.commitMessage = "feat: edited";
    review(s);
    const done = screen.getAllByRole("region")[0]!;
    expect(done.textContent).toBe("✓feat: editedCommitted");
    expect(within(done).queryByRole("button")).toBeNull();
    expect(screen.queryByText("Nothing left to review.")).toBeNull();
    s.stages[1]!.committed = true;
    review(s);
    expect(screen.getByText("Nothing left to review.")).toBeTruthy();
  });
});

describe("branch review", () => {
  const branch = { name: "feat/x", base: "main" };

  it("shows plain titles and explanations with nothing to commit or discard", async () => {
    const s = state({ branch });
    s.stages[0]!.header = "Token rules";
    s.stages[0]!.hunks[0] = hunk(1, { checks: [{ line: 2, text: "Old tokens will fail." }] });
    review(s);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Review feat/x");
    expect(screen.getByText(/compared with main/)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Token rules" })).toBeTruthy();
    expect(screen.getByText("Summary 1.")).toBeTruthy();
    expect(within(card(1)).getByRole("note").textContent).toContain("Old tokens will fail.");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /Commit|Discard/ })).toBeNull();
    await userEvent.click(within(card(1)).getByRole("button", { name: "Open file ↗" }));
    expect(sent.at(-1)).toEqual({ type: "openFile", hunkId: "h1" });
  });

  it("lists files without commit progress", () => {
    const s = state({ branch });
    s.stages[0]!.hunks[1]!.file = "src/file1.ts";
    review(s);
    const rail = screen.getByRole("navigation", { name: "Files" });
    expect(rail.textContent).toBe("file1.tsfile3.ts");
  });

  it("lists the titles of a one-file review unchanged", () => {
    const s = state({ branch });
    for (const stage of s.stages) for (const h of stage.hunks) h.file = "src/one.ts";
    s.stages[0]!.header = "Tokens: new rules";
    review(s);
    expect(within(screen.getByRole("navigation", { name: "Files" })).getByText("Tokens: new rules")).toBeTruthy();
  });
});

describe("reading", () => {
  const stages = () => screen.getAllByRole("region");

  function layOut(scrollY: number) {
    vi.stubGlobal("innerHeight", 500);
    vi.stubGlobal("scrollY", scrollY);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(2000);
    stages().forEach((el, i) => {
      el.getBoundingClientRect = () => ({ top: 100 + i * 900 - scrollY }) as DOMRect;
    });
    fireEvent.scroll(window);
  }
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("dims nothing while the page fits", () => {
    review();
    for (const s of stages()) expect(s.className).toBe("stage kind-mixed");
  });

  it("highlights the stage scrolled to and dims the others", () => {
    review();
    layOut(0);
    expect(stages().map((s) => s.className)).toEqual(["stage kind-mixed stage-reading", "stage kind-mixed stage-dimmed"]);
    layOut(1500);
    expect(stages().map((s) => s.className)).toEqual(["stage kind-mixed stage-dimmed", "stage kind-mixed stage-reading"]);
    expect(stages()[1]!.getAttribute("aria-current")).toBe("step");
  });

  it("highlights a stage that is clicked, and keeps it when the state updates", async () => {
    review();
    layOut(0);
    await userEvent.click(within(card(3)).getByText("new"));
    review();
    expect(stages()[1]!.className).toContain("stage-reading");
  });

  it("moves on to the next open stage after a commit", async () => {
    review();
    layOut(0);
    await userEvent.click(commitButton(0));
    const s = state();
    s.stages[0]!.committed = true;
    review(s);
    expect(stages()[1]!.className).toContain("stage-reading");
  });
});

describe("file rail", () => {
  const rail = () => screen.getByRole("navigation", { name: "Files" });
  const rows = () => within(rail()).getAllByRole("button");
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lists the files and ticks each when its changes are committed", () => {
    const s = state();
    s.stages[1]!.hunks.push(hunk(4, { file: "src/file1.ts" }));
    review(s);
    expect(rows().map((r) => r.textContent)).toEqual(["file1.ts, 0 of 2 changes committed", "file2.ts", "file3.ts"]);
    s.stages[0]!.committed = true;
    review(s);
    expect(rows().map((r) => r.textContent)).toEqual([
      "file1.ts, 1 of 2 changes committed",
      "✓file2.ts, committed",
      "file3.ts",
    ]);
  });

  it("marks new and deleted files", () => {
    const s = state();
    s.stages[0]!.hunks[0]!.status = "untracked";
    s.stages[0]!.hunks[1]!.status = "deleted";
    review(s);
    expect(rows().map((r) => r.title)).toEqual(["src/file1.ts (new file)", "src/file2.ts (file deleted)", "src/file3.ts"]);
    expect(within(rail()).getByText("file1.ts").className).toContain("rail-new");
    expect(within(rail()).getByText("file2.ts").tagName).toBe("DEL");
  });

  it("colours the mark of each file being read by its own changes", async () => {
    const s = state();
    s.stages[0]!.hunks[0]!.status = "untracked";
    s.stages[0]!.hunks[1]!.status = "deleted";
    review(s);
    vi.stubGlobal("scrollTo", vi.fn());
    await userEvent.click(rows()[0]!);
    expect(screen.getAllByRole("region")[0]!.className).toContain("kind-mixed");
    expect(rows()[0]!.className).toContain("rail-now kind-added");
    expect(rows()[1]!.className).toContain("rail-now kind-removed");
  });

  it("scrolls to the file and marks its stage as read", async () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    review();
    await userEvent.click(within(rail()).getByRole("button", { name: "file3.ts" }));
    expect(scrollTo).toHaveBeenCalled();
    expect(screen.getAllByRole("region")[1]!.className).toContain("stage-reading");
    expect(rows().map((r) => r.getAttribute("aria-current"))).toEqual(["false", "false", "true"]);
  });

  it("lists the commits when there is one file, and nothing when there is one commit", () => {
    const s = state();
    for (const st of s.stages) for (const h of st.hunks) h.file = "src/one.ts";
    review(s);
    expect(rail().textContent).toBe("one.tsValidate token idsAlign labels");
    s.stages.pop();
    review(s);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});

describe("actions", () => {
  it("offers no Open file for a deleted file", () => {
    const s = state();
    s.stages[0]!.hunks[0] = { ...s.stages[0]!.hunks[0]!, status: "deleted" };
    review(s);
    expect(within(card(1)).queryByRole("button", { name: "Open file ↗" })).toBeNull();
    expect(within(card(2)).getByRole("button", { name: "Open file ↗" })).toBeTruthy();
  });

  it("posts open file", async () => {
    review();
    await userEvent.click(within(card(1)).getByRole("button", { name: "Open file ↗" }));
    expect(sent.at(-1)).toEqual({ type: "openFile", hunkId: "h1" });
  });

  it("commits every change of the stage with the edited message, once", async () => {
    review();
    const field = screen.getAllByLabelText("Commit message")[0]!;
    await userEvent.clear(field);
    expect(commitButton(0).hasAttribute("disabled")).toBe(true);
    await userEvent.type(field, "feat: edited");
    await userEvent.click(commitButton(0));
    expect(sent.at(-1)).toEqual({ type: "commit", stageId: "s1", message: "feat: edited" });
    expect(commitButton(0).textContent).toBe("Commit");
    expect(commitButton(0).hasAttribute("disabled")).toBe(true);
    review();
    expect(commitButton(0).hasAttribute("disabled")).toBe(false);
  });
});

describe("discard", () => {
  it("requests, then confirms", async () => {
    review();
    await userEvent.click(within(card(1)).getByRole("button", { name: "Discard" }));
    expect(sent.at(-1)).toEqual({ type: "requestDiscard", hunkId: "h1" });
    host({ type: "confirmDiscard", hunkId: "h1" });
    const dialog = within(card(1)).getByRole("alertdialog");
    expect(dialog.textContent).toContain("Discard this hunk?");
    await userEvent.click(within(dialog).getByRole("button", { name: "Confirm discard" }));
    expect(sent.at(-1)).toEqual({ type: "confirmDiscard", hunkId: "h1" });
    expect(within(card(1)).queryByRole("alertdialog")).toBeNull();
  });

  it("sends nothing on cancel", async () => {
    review();
    host({ type: "confirmDiscard", hunkId: "h1" });
    const before = sent.length;
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(sent.length).toBe(before);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("stale", () => {
  it("shows the banner, disables actions and reruns", async () => {
    review();
    host({ type: "stale" });
    expect(screen.getByRole("alert").textContent).toContain("Files changed since this plan was made");
    for (const name of ["Discard", "Open file ↗", /^Commit/]) {
      for (const b of screen.getAllByRole("button", { name })) {
        expect(b.hasAttribute("disabled")).toBe(true);
      }
    }
    expect((screen.getAllByLabelText("Commit message")[0] as HTMLInputElement).disabled).toBe(true);
    const before = sent.length;
    fireEvent.click(within(card(1)).getByRole("button", { name: "Discard" }));
    expect(sent.length).toBe(before);
    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Rerun review" }));
    expect(sent.at(-1)).toEqual({ type: "rerun" });
  });

  it("re-enables actions when a new review arrives", () => {
    review();
    host({ type: "stale" });
    review();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(within(card(1)).getByRole("button", { name: "Discard" }).hasAttribute("disabled")).toBe(false);
  });

  it("drops a pending discard confirm", () => {
    review();
    host({ type: "confirmDiscard", hunkId: "h1" });
    host({ type: "stale" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
