import { useState } from "react";
import type { ReviewStage } from "../../src/contract";
import { changeKind } from "./change-kind";
import { HunkCard, type PendingDiscard } from "./HunkCard";
import { stageElementId } from "./reading";

interface Props {
  stage: ReviewStage;
  position: number;
  /** Undefined when no stage is singled out. */
  focus: "reading" | "dimmed" | undefined;
  disabled: boolean;
  committing: boolean;
  excluded: ReadonlySet<string>;
  pendingDiscard: PendingDiscard | undefined;
  onInclude(id: string, included: boolean): void;
  onRequestDiscard(id: string): void;
  onConfirmDiscard(id: string): void;
  onCancelDiscard(): void;
  onOpenFile(id: string): void;
  onCommit(message: string, hunkIds: string[]): void;
  onRead(): void;
}

function commitLabel(chosen: number, total: number): string {
  if (total === 1) return "Commit";
  return chosen === total ? `Commit ${total} changes` : `Commit ${chosen} of ${total} changes`;
}

export function StageSection({
  stage,
  position,
  focus,
  disabled,
  committing,
  excluded,
  onCommit,
  onRead,
  ...card
}: Props) {
  const [message, setMessage] = useState(stage.commitMessage);
  const label = `Stage ${position}: ${stage.header}`;
  if (stage.committed) {
    return (
      <section id={stageElementId(stage.id)} className="stage stage-done" aria-label={label}>
        <span className="done-mark" aria-hidden="true">✓</span>
        <code>{stage.commitMessage}</code>
        <span>Committed</span>
      </section>
    );
  }

  const chosen = stage.hunks.filter((h) => !excluded.has(h.id)).map((h) => h.id);
  const fieldId = `commit-message-${stage.id}`;
  return (
    <section
      id={stageElementId(stage.id)}
      className={["stage", `stage-${changeKind(stage.hunks)}`, focus && `stage-${focus}`].filter(Boolean).join(" ")}
      aria-label={label}
      aria-current={focus === "reading" ? "step" : undefined}
      onPointerDown={onRead}
      onFocus={onRead}
    >
      <h2 className="stage-title">
        <label className="sr-only" htmlFor={fieldId}>Commit message</label>
        <input
          id={fieldId}
          type="text"
          value={message}
          disabled={disabled || committing}
          onChange={(e) => setMessage(e.target.value)}
        />
      </h2>
      {stage.hunks.map((hunk) => (
        <HunkCard
          key={hunk.id}
          hunk={hunk}
          disabled={disabled || committing}
          included={!excluded.has(hunk.id)}
          {...card}
        />
      ))}
      <div className="commit-row controls">
        <button
          type="button"
          disabled={disabled || committing || chosen.length === 0 || message.trim() === ""}
          onClick={() => onCommit(message, chosen)}
        >
          {committing ? "Committing…" : commitLabel(chosen.length, stage.hunks.length)}
        </button>
      </div>
    </section>
  );
}
