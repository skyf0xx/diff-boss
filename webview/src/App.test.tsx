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
    staged: false,
    ...over,
  };
}

function state(over: Partial<ReviewState> = {}): ReviewState {
  return {
    stages: [
      {
        header: "feat(balance): validate token ids",
        commitMessage: "feat(balance): validate token ids",
        committed: false,
        hunks: [hunk(1), hunk(2, { staged: true })],
      },
      {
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
  return within(screen.getAllByRole("region")[stage]!).getByRole("button", { name: "Commit" });
}

beforeEach(() => {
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

describe("readability", () => {
  it("marks a hunk whose summary is hard to read and leaves the others plain", () => {
    const s = state();
    s.stages[0]!.hunks[0] = { ...s.stages[0]!.hunks[0]!, readabilityGrade: 8.94 };
    review(s);
    expect(within(card(1)).getByText("Hard to read · grade 8.9")).toBeTruthy();
    expect(within(card(2)).queryByText(/Hard to read/)).toBeNull();
    expect(within(card(1)).getByText("Summary 1.")).toBeTruthy();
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
  it("renders stages, cards, labels and commit controls", () => {
    review();
    expect(screen.getByText("feat(balance): validate token ids")).toBeTruthy();
    expect(screen.getByText("fix(ui): align labels")).toBeTruthy();
    const c1 = card(1);
    expect(within(c1).getByText("Summary 1.")).toBeTruthy();
    expect(within(c1).getByText("Line 1")).toBeTruthy();
    expect(within(c1).queryByText(/diff --git/)).toBeNull();
    expect(within(c1).queryByText(/^[+-]/)).toBeNull();
    expect(within(c1).getByText("new").closest(".diff-line")?.className).toContain("diff-added");
    expect(within(c1).getByText("old").closest(".diff-line")?.className).toContain("diff-removed");
    expect(within(c1).getByText("keep", { exact: false }).closest(".diff-line")?.className).toContain("diff-context");
    expect(within(c1).getByRole("button", { name: "Stage" })).toBeTruthy();
    expect(within(c1).getByRole("button", { name: "Discard" })).toBeTruthy();
    expect(within(c1).getByRole("button", { name: "Open file ↗" })).toBeTruthy();
    expect(within(card(2)).getByText("Summary 2.")).toBeTruthy();
    expect(card(3).querySelector(".card-summary")).toBeNull();
    expect(commitButton(0)).toBeTruthy();
    expect(commitButton(1)).toBeTruthy();
    const fields = screen.getAllByLabelText("Commit message") as HTMLInputElement[];
    expect(fields[0].value).toBe("feat(balance): validate token ids");
  });

  it("shows staged cards with Staged and Unstage", () => {
    review();
    const c2 = card(2);
    expect(within(c2).getByText("✓ Staged")).toBeTruthy();
    expect(within(c2).getByRole("button", { name: "Unstage" })).toBeTruthy();
    expect(within(c2).queryByRole("button", { name: "Stage" })).toBeNull();
  });

  it("marks committed stages done", () => {
    const s = state();
    s.stages[0].committed = true;
    review(s);
    const stages = screen.getAllByRole("region");
    expect(stages[0].className).toContain("stage-done");
    expect(stages[0].textContent).toContain("✓ Committed");
    expect(within(card(1)).getByRole("button", { name: "Stage" }).hasAttribute("disabled")).toBe(true);
    expect(within(stages[0]!).queryByRole("button", { name: "Commit" })).toBeNull();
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
    for (const s of stages()) expect(s.className).toBe("stage");
  });

  it("highlights the stage scrolled to and dims the others", () => {
    review();
    layOut(0);
    expect(stages().map((s) => s.className)).toEqual(["stage stage-reading", "stage stage-dimmed"]);
    layOut(1500);
    expect(stages().map((s) => s.className)).toEqual(["stage stage-dimmed", "stage stage-reading"]);
    expect(stages()[1]!.getAttribute("aria-current")).toBe("step");
  });

  it("highlights a stage that is clicked, and keeps it when the state updates", async () => {
    review();
    layOut(0);
    await userEvent.click(within(card(3)).getByRole("button", { name: "Stage" }));
    review();
    expect(stages()[1]!.className).toContain("stage-reading");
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

  it("posts stage, unstage and open file", async () => {
    review();
    await userEvent.click(within(card(1)).getByRole("button", { name: "Stage" }));
    await userEvent.click(within(card(2)).getByRole("button", { name: "Unstage" }));
    await userEvent.click(within(card(1)).getByRole("button", { name: "Open file ↗" }));
    expect(sent.slice(1)).toEqual([
      { type: "stageHunk", hunkId: "h1" },
      { type: "unstageHunk", hunkId: "h2" },
      { type: "openFile", hunkId: "h1" },
    ]);
  });

  it("commits with the edited message", async () => {
    review();
    const field = screen.getAllByLabelText("Commit message")[0];
    await userEvent.clear(field);
    await userEvent.type(field, "feat: edited");
    await userEvent.click(commitButton(0));
    expect(sent.at(-1)).toEqual({ type: "commit", stageIndex: 0, message: "feat: edited" });
  });

  it("disables commit until a hunk of the stage is staged", () => {
    const s = state();
    s.stages[0]!.hunks = [hunk(1), hunk(2)];
    review(s);
    expect(commitButton(0).hasAttribute("disabled")).toBe(true);
  });

  it("blocks commit while another stage has staged hunks, and links to it", async () => {
    const s = state();
    s.stages[1]!.hunks = [hunk(3, { staged: true })];
    review(s);
    const [first, second] = screen.getAllByRole("region") as [HTMLElement, HTMLElement];
    expect(within(second).getByRole("button", { name: "Commit" }).hasAttribute("disabled")).toBe(true);
    const scroll = vi.fn();
    first.scrollIntoView = scroll;
    await userEvent.click(within(second).getByRole("button", { name: "currently staged" }));
    expect(scroll).toHaveBeenCalled();
    expect(first.className).toContain("stage-reading");
    expect(second.className).toContain("stage-dimmed");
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
    for (const name of ["Stage", "Discard", "Unstage", "Open file ↗", "Commit"]) {
      for (const b of screen.getAllByRole("button", { name })) {
        expect(b.hasAttribute("disabled")).toBe(true);
      }
    }
    expect((screen.getAllByLabelText("Commit message")[0] as HTMLInputElement).disabled).toBe(true);
    const before = sent.length;
    fireEvent.click(within(card(1)).getByRole("button", { name: "Stage" }));
    expect(sent.length).toBe(before);
    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Rerun review" }));
    expect(sent.at(-1)).toEqual({ type: "rerun" });
  });

  it("re-enables actions when a new review arrives", () => {
    review();
    host({ type: "stale" });
    review();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(within(card(1)).getByRole("button", { name: "Stage" }).hasAttribute("disabled")).toBe(false);
  });

  it("drops a pending discard confirm", () => {
    review();
    host({ type: "confirmDiscard", hunkId: "h1" });
    host({ type: "stale" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
