import type { ReviewHunk } from "../../src/contract";
import { DiffView } from "./DiffView";
import { hunkElementId } from "./reading";

export interface PendingDiscard {
  hunkId: string;
}

interface Props {
  hunk: ReviewHunk;
  disabled: boolean;
  pendingDiscard: PendingDiscard | undefined;
  included: boolean;
  onInclude(id: string, included: boolean): void;
  onRequestDiscard(id: string): void;
  onConfirmDiscard(id: string): void;
  onCancelDiscard(): void;
  onOpenFile(id: string): void;
}

const FILE_HEADINGS: Partial<Record<ReviewHunk["status"], string>> = {
  deleted: "File deleted",
  added: "New file",
  untracked: "New file",
};

function withCode(text: string) {
  return text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

export function HunkCard({ hunk, disabled, included, pendingDiscard, ...on }: Props) {
  const confirming = pendingDiscard?.hunkId === hunk.id ? pendingDiscard : undefined;
  return (
    <article id={hunkElementId(hunk.id)} className={included ? "card" : "card card-excluded"} aria-label={`Hunk ${hunk.number}: ${hunk.file}`}>
      <label className="card-summary">
        <input
          type="checkbox"
          checked={included}
          disabled={disabled}
          onChange={(e) => on.onInclude(hunk.id, e.target.checked)}
        />
        {hunk.summary ? <span>{withCode(hunk.summary)}</span> : <span className="muted">Include this change</span>}
      </label>
      {hunk.readabilityGrade !== undefined && (
        <p className="readability" title="Reading grade above 8. The summary may use long or uncommon words.">
          Hard to read · grade {hunk.readabilityGrade.toFixed(1)}
        </p>
      )}
      <DiffView patch={hunk.patch} file={hunk.file} heading={FILE_HEADINGS[hunk.status]} deleted={hunk.status === "deleted"}>
        {hunk.status === "renamed" && <span className="muted">Renamed</span>}
        <button type="button" className="quiet" disabled={disabled} onClick={() => on.onRequestDiscard(hunk.id)}>
          Discard
        </button>
        {hunk.status !== "deleted" && (
          <button type="button" className="quiet" disabled={disabled} onClick={() => on.onOpenFile(hunk.id)}>
            Open file ↗
          </button>
        )}
      </DiffView>
      {confirming && (
        <div className="confirm" role="alertdialog" aria-label={`Confirm discard of hunk ${hunk.number}`}>
          <p>Discard this hunk? Its change is removed from the working tree.</p>
          <button type="button" disabled={disabled} onClick={() => on.onConfirmDiscard(hunk.id)}>
            Confirm discard
          </button>
          <button type="button" className="secondary" onClick={on.onCancelDiscard}>
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
