import { useState } from "react";
import { TrashIcon } from "./Icons";

interface BulkBarProps {
  /** Number of nodes the active JSONPath query matched. */
  matchCount: number;
  truncated: boolean;
  onSetValue: (raw: string) => void;
  onMask: () => void;
  onDeleteAll: () => void;
}

/**
 * Bulk actions over the current JSONPath matches. Rendered only while a
 * query with matches is active, so it costs nothing the rest of the time.
 */
export function BulkBar({ matchCount, truncated, onSetValue, onMask, onDeleteAll }: BulkBarProps) {
  const [draft, setDraft] = useState("");

  const apply = () => {
    if (draft.trim().length === 0) return;
    onSetValue(draft);
    setDraft("");
  };

  return (
    <div className="bulkbar" role="toolbar" aria-label="Bulk edit matched nodes">
      <span className="bulkbar-count">
        {matchCount.toLocaleString()}
        {truncated ? "+" : ""} matched
      </span>
      <input
        className="bulkbar-input"
        placeholder="New value (JSON or text)…"
        value={draft}
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") apply();
        }}
        aria-label="Replacement value for all matches"
      />
      <button
        type="button"
        className="btn"
        onClick={apply}
        disabled={draft.trim().length === 0}
        title="Set every matched node to this value"
      >
        Set all
      </button>
      <button
        type="button"
        className="btn"
        onClick={onMask}
        title='Replace every matched primitive value with "***"'
      >
        Mask
      </button>
      <button
        type="button"
        className="btn btn--danger"
        onClick={onDeleteAll}
        title="Delete every matched node from the document"
      >
        <TrashIcon size={14} />
        <span>Delete all</span>
      </button>
    </div>
  );
}
