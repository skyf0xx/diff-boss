import { useCallback, useEffect, useState } from "react";
import {
  HostToWebviewSchema,
  STALE_MESSAGE,
  formatProblems,
  type Problem,
  type ReviewState,
  type WebviewToHost,
} from "../../src/contract";
import { changeKind } from "./change-kind";
import { FileRail } from "./FileRail";
import type { PendingDiscard } from "./HunkCard";
import { useReadingStage } from "./reading";
import { ReadingStrip } from "./ReadingStrip";
import { StageSection } from "./StageSection";
import type { VsCodeApi } from "./vscode";

type View =
  | { kind: "loading" }
  | { kind: "failed"; problems: Problem[] }
  | { kind: "review"; state: ReviewState };

export function App({ api }: { api: VsCodeApi }) {
  const [view, setView] = useState<View>({ kind: "loading" });
  const [stale, setStale] = useState(false);
  const [discard, setDiscard] = useState<PendingDiscard | undefined>();
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const [committing, setCommitting] = useState<string | undefined>();

  const post = useCallback((m: WebviewToHost) => api.postMessage(m), [api]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const parsed = HostToWebviewSchema.safeParse(event.data);
      if (!parsed.success) return;
      const msg = parsed.data;
      setCommitting(undefined);
      switch (msg.type) {
        case "stale":
          setStale(true);
          setDiscard(undefined);
          return;
        case "confirmDiscard":
          setDiscard({ hunkId: msg.hunkId });
          return;
        case "review":
          setView({ kind: "review", state: msg.state });
          break;
        case "failed":
          setView({ kind: "failed", problems: msg.problems });
          break;
        case "loading":
          setView({ kind: "loading" });
          setExcluded(new Set());
          break;
      }
      setStale(false);
      setDiscard(undefined);
    };
    window.addEventListener("message", onMessage);
    api.postMessage({ type: "ready" });
    return () => window.removeEventListener("message", onMessage);
  }, [api]);

  const stages = view.kind === "review" ? view.state.stages : [];
  const open = stages.filter((s) => !s.committed);
  const { reading, read, go } = useReadingStage(open.map((s) => s.id));

  const current = stages.find((s) => s.id === reading);

  const rerun = () => post({ type: "rerun" });
  const include = (hunkId: string, included: boolean) =>
    setExcluded((before) => {
      const next = new Set(before);
      if (included) next.delete(hunkId);
      else next.add(hunkId);
      return next;
    });

  return (
    <div className="app">
      <FileRail stages={stages} reading={reading} onGo={go} />
      <main className="review">
        <h1>Review unstaged changes</h1>
        {stale && (
          <div className="banner" role="alert">
            <span>{STALE_MESSAGE}</span>
            <button type="button" onClick={rerun}>
              Rerun review
            </button>
          </div>
        )}
        {view.kind === "loading" && <p role="status">Collecting changes…</p>}
        {view.kind === "failed" && (
          <section className="failed" aria-label="Plan failed">
            <p>The plan could not be validated.</p>
            <ul className="problems">
              {formatProblems(view.problems).map((line, i) => (
                <li key={i}>
                  <code>{line}</code>
                </li>
              ))}
            </ul>
            <button type="button" onClick={rerun}>
              Rerun review
            </button>
          </section>
        )}
        {stages.map((stage, i) => (
          <StageSection
            key={stage.id}
            stage={stage}
            position={i + 1}
            focus={reading === undefined ? undefined : reading === stage.id ? "reading" : "dimmed"}
            disabled={stale}
            committing={committing === stage.id}
            excluded={excluded}
            pendingDiscard={discard}
            onRead={() => read(stage.id)}
            onInclude={include}
            onRequestDiscard={(hunkId) => post({ type: "requestDiscard", hunkId })}
            onConfirmDiscard={(hunkId) => {
              setDiscard(undefined);
              post({ type: "confirmDiscard", hunkId });
            }}
            onCancelDiscard={() => setDiscard(undefined)}
            onOpenFile={(hunkId) => post({ type: "openFile", hunkId })}
            onCommit={(message, hunkIds) => {
              setCommitting(stage.id);
              post({ type: "commit", stageId: stage.id, message, hunkIds });
            }}
          />
        ))}
        {current && <ReadingStrip stageId={current.id} kind={changeKind(current.hunks)} />}
        {view.kind === "review" && open.length === 0 && <p role="status">Nothing left to review.</p>}
      </main>
    </div>
  );
}
