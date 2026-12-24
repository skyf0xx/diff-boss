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
  /** Shows a plain title, with nothing to commit or discard. */
  readOnly: boolean;
  disabled: boolean;
  committing: boolean;
  pendingDiscard: PendingDiscard | undefined;
  onRequestDiscard(id: string): void;
  onConfirmDiscard(id: string): void;
  onCancelDiscard(): void;
  onOpenFile(id: string): void;
  onCommit(message: string): void;
  onRead(): void;
}

export function StageSection({
  stage,
  position,
  focus,
  readOnly,
  disabled,
  committing,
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

  const fieldId = `commit-message-${stage.id}`;
  return (
    <section
      id={stageElementId(stage.id)}
      className={["stage", `kind-${changeKind(stage.hunks)}`, focus && `stage-${focus}`].filter(Boolean).join(" ")}
      aria-label={label}
      aria-current={focus === "reading" ? "step" : undefined}
      onPointerDown={onRead}
      onFocus={onRead}
    >
      {readOnly ? (
        <h2 className="stage-title-plain">{stage.header}</h2>
      ) : (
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
      )}
      {stage.hunks.map((hunk) => (
        <HunkCard
          key={hunk.id}
          hunk={hunk}
          readOnly={readOnly}
          disabled={disabled || committing}
          {...card}
        />
      ))}
      {!readOnly && (
        <div className="commit-row controls">
          <button
            type="button"
            disabled={disabled || committing || message.trim() === ""}
            onClick={() => onCommit(message)}
          >
            Commit
          </button>
        </div>
      )}
    </section>
  );
}
