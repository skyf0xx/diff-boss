import { useState } from "react";
import type { ReviewStage } from "../../src/contract";
import { HunkCard, type PendingDiscard } from "./HunkCard";

interface Props {
  stage: ReviewStage;
  index: number;
  current: boolean;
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
  onSkip(index: number): void;
}

export function StageSection({ stage, index, current, disabled, blockedBy, onCommit, onSkip, ...card }: Props) {
  const [message, setMessage] = useState(stage.commitMessage);
  const fieldId = `commit-message-${index}`;
  const hasStaged = stage.hunks.some((h) => h.staged);
  const committable = current || hasStaged;
  const cls = ["stage", current ? "stage-current" : "", stage.committed ? "stage-done" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <section id={`stage-${index}`} className={cls} aria-label={`Stage ${index + 1}: ${stage.header}`} aria-current={current ? "step" : undefined}>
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
          {committable && blockedBy !== undefined && (
            <p className="blocked">
              Commit or unstage the{" "}
              <button
                type="button"
                className="inline-link"
                onClick={() => document.getElementById(`stage-${blockedBy}`)?.scrollIntoView({ behavior: "smooth" })}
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
            <button
              type="button"
              className="secondary"
              disabled={disabled || !current}
              onClick={() => onSkip(index)}
            >
              Skip
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
