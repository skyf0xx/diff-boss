import type { ReviewHunk } from "../../src/contract";
import { DiffView } from "./DiffView";
import { Icon } from "./Icon";
import { hunkElementId } from "./reading";
import { Summary } from "./Summary";

export interface PendingDiscard {
  hunkId: string;
}

interface Props {
  hunk: ReviewHunk;
  readOnly: boolean;
  disabled: boolean;
  pendingDiscard: PendingDiscard | undefined;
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

export function HunkCard({ hunk, readOnly, disabled, pendingDiscard, ...on }: Props) {
  const confirming = pendingDiscard?.hunkId === hunk.id ? pendingDiscard : undefined;
  return (
    <article id={hunkElementId(hunk.id)} className="card" aria-label={`Hunk ${hunk.number}: ${hunk.file}`}>
      {hunk.summary && (
        <div className="card-summary">
          <Icon name="info" />
          <Summary text={hunk.summary} />
        </div>
      )}
      <DiffView patch={hunk.patch} checks={hunk.checks} file={hunk.file} heading={FILE_HEADINGS[hunk.status]} deleted={hunk.status === "deleted"}>
        {hunk.status === "renamed" && <span className="muted">Renamed</span>}
        {!readOnly && (
          <button type="button" className="quiet" disabled={disabled} onClick={() => on.onRequestDiscard(hunk.id)}>
            Discard
          </button>
        )}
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
