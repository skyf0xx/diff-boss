import { useState } from "react";
import type { ReviewStage } from "../../src/contract";
import { HunkCard, type PendingDiscard } from "./HunkCard";
import { stageId } from "./reading";

interface Props {
  stage: ReviewStage;
  index: number;
  /** Undefined when no stage is singled out. */
  focus: "reading" | "dimmed" | undefined;
  disabled: boolean;
  /** Another stage with staged hunks, which would end up in this stage's commit. */
  blockedBy: number | undefined;
  pendingDiscard: PendingDiscard | undefined;
  onStage(id: string): void;
  onUnstage(id: string): void;
  onRequestDiscard(id: string): void;
  onConfirmDiscard(id: string): void;
  onCancelDiscard(): void;
  onOpenFile(id: string): void;
  onCommit(index: number, message: string): void;
  onRead(): void;
  onReveal(index: number): void;
}

export function StageSection({ stage, index, focus, disabled, blockedBy, onCommit, onRead, onReveal, ...card }: Props) {
  const [message, setMessage] = useState(stage.commitMessage);
  const fieldId = `commit-message-${index}`;
  const hasStaged = stage.hunks.some((h) => h.staged);
  const cls = ["stage", focus ? `stage-${focus}` : "", stage.committed ? "stage-done" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <section
      id={stageId(index)}
      className={cls}
      aria-label={`Stage ${index + 1}: ${stage.header}`}
      aria-current={focus === "reading" ? "step" : undefined}
      onPointerDown={onRead}
      onFocus={onRead}
    >
      <h2 className="stage-header">
        <code>{stage.header}</code>
        {stage.committed && <span className="badge">✓ Committed</span>}
      </h2>
      {stage.hunks.map((hunk) => (
        <HunkCard key={hunk.id} hunk={hunk} disabled={disabled || stage.committed} {...card} />
      ))}
      {!stage.committed && (
        <div className="commit-row">
          <label htmlFor={fieldId}>Commit message</label>
          <input
            id={fieldId}
            type="text"
            value={message}
            disabled={disabled}
            onChange={(e) => setMessage(e.target.value)}
          />
          {hasStaged && blockedBy !== undefined && (
            <p className="blocked">
              Commit or unstage the{" "}
              <button
                type="button"
                className="inline-link"
                onClick={() => onReveal(blockedBy)}
              >
                currently staged
              </button>{" "}
              hunks first.
            </p>
          )}
          <div className="actions">
            <button
              type="button"
              disabled={disabled || !hasStaged || blockedBy !== undefined}
              onClick={() => onCommit(index, message)}
            >
              Commit
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
