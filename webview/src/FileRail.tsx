import { useEffect, useRef, type ReactNode } from "react";
import type { ReviewStage } from "../../src/contract";
import { changeKind, type ChangeKind } from "./change-kind";
import { fileProgress, shortHeader } from "./files";

const MAX_PIPS = 6;
const KIND_NOTE = { new: " (new file)", deleted: " (file deleted)", edited: "" };

interface Props {
  stages: readonly ReviewStage[];
  reading: string | undefined;
  /** Nothing gets committed, so there is no progress to show. */
  readOnly: boolean;
  onGo(stageId: string, hunkId: string): void;
}

/** The files of the review, each marked as its changes are committed. */
export function FileRail({ stages, reading, readOnly, onGo }: Props) {
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector('[aria-current="true"]')?.getBoundingClientRect();
    if (!box || !row) return;
    const { top, bottom } = box.getBoundingClientRect();
    if (row.top < top) box.scrollTop -= top - row.top;
    else if (row.bottom > bottom) box.scrollTop += row.bottom - bottom;
  }, [reading]);

  const files = fileProgress(stages);
  const readingHunks = stages.find((s) => s.id === reading)?.hunks ?? [];
  const only = files.length === 1 ? files[0]! : undefined;
  if (files.length === 0 || (only && stages.length === 1)) return null;

  return (
    <nav className="rail" aria-label="Files" ref={list}>
      {only && <p className="rail-file" title={only.path}>{only.label}</p>}
      <ul>
        {only
          ? stages.map((s) => (
              <Row
                key={s.id}
                state={s.committed ? "done" : s.id === reading ? "now" : "todo"}
                current={s.id === reading}
                kind={changeKind(s.hunks)}
                onClick={() => onGo(s.id, s.hunks[0]!.id)}
              >
                <span className="rail-name">{readOnly ? s.header : shortHeader(s.committed ? s.commitMessage : s.header)}</span>
              </Row>
            ))
          : files.map((f) => {
              const current = reading !== undefined && f.stageIds.includes(reading);
              const done = f.done === f.total;
              const Name = f.kind === "deleted" ? "del" : "span";
              return (
                <Row
                  key={f.path}
                  title={f.path + KIND_NOTE[f.kind]}
                  state={done ? "done" : current ? "now" : "todo"}
                  current={current}
                  kind={changeKind(readingHunks.filter((h) => h.file === f.path))}
                  onClick={() => onGo(f.target.stageId, f.target.hunkId)}
                >
                  <Name className={`rail-name mono rail-${f.kind}`}>{f.label}</Name>
                  {f.total > 1 && !done && !readOnly && <Pips done={f.done} total={f.total} />}
                </Row>
              );
            })}
      </ul>
    </nav>
  );
}

interface RowProps {
  state: "done" | "now" | "todo";
  current: boolean;
  /** What the marked changes do, for the colour of the mark. */
  kind: ChangeKind;
  title?: string;
  onClick(): void;
  children: ReactNode;
}

function Row({ state, current, kind, title, onClick, children }: RowProps) {
  return (
    <li>
      <button type="button" className={`rail-row rail-${state} kind-${kind}`} aria-current={current} title={title} onClick={onClick}>
        <span className="rail-mark" aria-hidden="true">{state === "done" ? "✓" : ""}</span>
        {children}
        {state === "done" && <span className="sr-only">, committed</span>}
      </button>
    </li>
  );
}

function Pips({ done, total }: { done: number; total: number }) {
  return (
    <span className="rail-pips">
      <span className="sr-only">, {done} of {total} changes committed</span>
      {total > MAX_PIPS ? (
        <span aria-hidden="true">{done}/{total}</span>
      ) : (
        Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < done ? "pip pip-done" : "pip"} aria-hidden="true" />
        ))
      )}
    </span>
  );
}
