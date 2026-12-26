import { memo, useState } from "react";
import type { JsonValue } from "../utils/json";
import { parseExact, writtenNumber } from "../utils/numbers";
import { formatPath, pathKey, type PathSegment } from "../utils/path";
import { childEntries, getValueType, isContainer, looksLikeEmbeddedJson } from "../utils/tree";
import { Highlight } from "./Highlight";

/** Path segment marking a subtree parsed out of a stringified-JSON value. */
const EMBEDDED_SEGMENT = "‹parsed›";

/** Children drawn at first, and added by each "Show more". */
const CHILD_STEP = 200;

interface EmbeddedState {
  /** Source string the value was parsed from — invalidates on doc edits. */
  src: string;
  value: JsonValue;
}

export interface TreeNodeProps {
  value: JsonValue;
  /** How a number is written, when parsing rounded it. */
  written?: string;
  segments: PathSegment[];
  /** Object key or array index label for this node (null for the root). */
  label: PathSegment | null;
  isExpanded: (key: string) => boolean;
  onToggle: (key: string) => void;
  onCopyValue: (value: JsonValue, written?: string) => void;
  onCopyPath: (segments: PathSegment[]) => void;
  onEditValue: (segments: PathSegment[], raw: string) => void;
  onRenameKey: (segments: PathSegment[], newKey: string) => void;
  onDelete: (segments: PathSegment[]) => void;
  /** Parsed-from-string subtrees are views, not document nodes — no editing. */
  readOnly?: boolean;
  query: string;
  matches: Set<string>;
  /** Containers with a match inside: drawn even far down a long list. */
  reveal: Set<string>;
  depth: number;
}

/** Editor input for inline value/key edits — commits on Enter, cancels on Esc. */
function InlineInput({
  initial,
  ariaLabel,
  onCommit,
  onCancel,
}: {
  initial: string;
  ariaLabel: string;
  onCommit: (text: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  return (
    <input
      className="tv-edit-input"
      value={draft}
      autoFocus
      spellCheck={false}
      aria-label={ariaLabel}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => onCommit(draft)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onCommit(draft);
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
    />
  );
}

function PrimitiveValue({ value, written, query }: { value: JsonValue; written?: string; query: string }) {
  const type = getValueType(value);
  if (type === "string") {
    return (
      <span className="tv-value tv-string">
        "<Highlight text={String(value)} query={query} />"
      </span>
    );
  }
  if (type === "null") {
    return <span className="tv-value tv-null">null</span>;
  }
  return (
    <span className={`tv-value tv-${type}`}>
      <Highlight text={written ?? String(value)} query={query} />
    </span>
  );
}

function TreeNodeImpl(props: TreeNodeProps) {
  const {
    value,
    written,
    segments,
    label,
    isExpanded,
    onToggle,
    onCopyValue,
    onCopyPath,
    onEditValue,
    onRenameKey,
    onDelete,
    readOnly = false,
    query,
    matches,
    reveal,
    depth,
  } = props;

  const key = pathKey(segments);
  const container = isContainer(value);
  const expanded = container && isExpanded(key);
  const entries = container ? childEntries(value) : [];
  const isArray = Array.isArray(value);
  const [limit, setLimit] = useState(CHILD_STEP);
  // Drawing a list of many thousands would freeze the page.
  const shown = expanded ? entries.slice(0, limit) : [];
  if (expanded && entries.length > limit && matches.size > 0) {
    for (const entry of entries.slice(limit)) {
      if (shown.length >= limit + CHILD_STEP) break;
      const childKey = pathKey([...segments, entry[0]]);
      if (matches.has(childKey) || reveal.has(childKey)) shown.push(entry);
    }
  }
  const isMatch = matches.has(key);
  const [hovered, setHovered] = useState(false);

  // Inline editing (double-click a value or an object key).
  const [editing, setEditing] = useState<"value" | "key" | null>(null);
  const editable = !readOnly;
  const isRoot = segments.length === 0;
  const renamable = editable && typeof label === "string";

  const valueAsText =
    typeof value === "string" ? value : value === null ? "null" : (written ?? String(value));

  const commitValue = (text: string) => {
    setEditing(null);
    if (text !== valueAsText) onEditValue(segments, text);
  };

  const commitKey = (text: string) => {
    setEditing(null);
    const next = text.trim();
    if (next && next !== label) onRenameKey(segments, next);
  };

  // Stringified-JSON values can be expanded in place as a real subtree.
  const [embedded, setEmbedded] = useState<EmbeddedState | null>(null);
  const [embedFailedFor, setEmbedFailedFor] = useState<string | null>(null);
  const isString = typeof value === "string";
  const embeddable = isString && looksLikeEmbeddedJson(value);
  const embeddedActive = embeddable && embedded !== null && embedded.src === value;
  const embedFailed = embeddable && embedFailedFor === value;

  const handleToggleEmbedded = () => {
    if (embeddedActive) {
      setEmbedded(null);
      return;
    }
    try {
      const parsed = parseExact(value as string) as JsonValue;
      setEmbedded({ src: value as string, value: parsed });
      // Open the parsed root so the subtree is visible immediately.
      const embeddedKey = pathKey([...segments, EMBEDDED_SEGMENT]);
      if (!isExpanded(embeddedKey)) onToggle(embeddedKey);
    } catch {
      setEmbedFailedFor(value as string);
    }
  };

  const summary = isArray
    ? `[] ${entries.length} ${entries.length === 1 ? "item" : "items"}`
    : `{} ${entries.length} ${entries.length === 1 ? "key" : "keys"}`;

  const labelText =
    label === null ? "root" : typeof label === "number" ? String(label) : label;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!container) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onToggle(key);
    } else if (e.key === "ArrowRight" && !expanded) {
      e.preventDefault();
      onToggle(key);
    } else if (e.key === "ArrowLeft" && expanded) {
      e.preventDefault();
      onToggle(key);
    }
  };

  return (
    <div className="tv-node" style={{ ["--depth" as string]: depth }}>
      <div
        className={`tv-row${isMatch ? " tv-row--match" : ""}`}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <span className="tv-indent" aria-hidden="true" />
        {container ? (
          <button
            type="button"
            className={`tv-toggle${expanded ? " is-open" : ""}`}
            onClick={() => onToggle(key)}
            onKeyDown={handleKeyDown}
            aria-expanded={expanded}
            aria-label={`${expanded ? "Collapse" : "Expand"} ${formatPath(segments)}`}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : (
          <span className="tv-toggle tv-toggle--leaf" aria-hidden="true" />
        )}

        <span className="tv-key">
          {editing === "key" ? (
            <InlineInput
              initial={labelText}
              ariaLabel={`Rename key ${labelText}`}
              onCommit={commitKey}
              onCancel={() => setEditing(null)}
            />
          ) : label === null ? (
            <span className="tv-key-root">root</span>
          ) : typeof label === "number" ? (
            <span className="tv-key-index">{labelText}</span>
          ) : (
            <span
              onDoubleClick={renamable ? () => setEditing("key") : undefined}
              title={renamable ? "Double-click to rename" : undefined}
            >
              <Highlight text={labelText} query={query} />
            </span>
          )}
          <span className="tv-colon">:</span>
        </span>

        {container ? (
          <button
            type="button"
            className="tv-summary"
            onClick={() => onToggle(key)}
            tabIndex={-1}
          >
            {expanded ? (isArray ? "[" : "{") : summary}
          </button>
        ) : editing === "value" ? (
          <InlineInput
            initial={valueAsText}
            ariaLabel={`Edit value of ${formatPath(segments)}`}
            onCommit={commitValue}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <span
            onDoubleClick={editable ? () => setEditing("value") : undefined}
            title={editable ? "Double-click to edit (JSON or plain text)" : undefined}
          >
            <PrimitiveValue value={value} written={written} query={query} />
          </span>
        )}

        {embeddable && (
          <button
            type="button"
            className={`tv-embed${embeddedActive ? " is-open" : ""}${embedFailed ? " is-error" : ""}`}
            onClick={handleToggleEmbedded}
            title={
              embedFailed
                ? "Not valid JSON"
                : embeddedActive
                  ? "Collapse parsed JSON"
                  : "Parse embedded JSON string"
            }
          >
            {embedFailed ? "{✕}" : embeddedActive ? "{−}" : "{…}"}
          </button>
        )}

        <span className={`tv-actions${hovered ? " is-visible" : ""}`}>
          <button
            type="button"
            className="tv-action"
            title="Copy value"
            aria-label={`Copy value of ${formatPath(segments)}`}
            onClick={() => onCopyValue(value, written)}
          >
            <CopyIcon />
          </button>
          <button
            type="button"
            className="tv-action"
            title="Copy path"
            aria-label={`Copy path ${formatPath(segments)}`}
            onClick={() => onCopyPath(segments)}
          >
            <PathIcon />
          </button>
          {editable && !isRoot && (
            <button
              type="button"
              className="tv-action tv-action--danger"
              title="Delete node"
              aria-label={`Delete ${formatPath(segments)}`}
              onClick={() => onDelete(segments)}
            >
              <DeleteIcon />
            </button>
          )}
        </span>
      </div>

      {embeddedActive && embedded && (
        <div className="tv-children tv-children--embedded">
          <TreeNode
            value={embedded.value}
            segments={[...segments, EMBEDDED_SEGMENT]}
            label={EMBEDDED_SEGMENT}
            isExpanded={isExpanded}
            onToggle={onToggle}
            onCopyValue={onCopyValue}
            onCopyPath={onCopyPath}
            onEditValue={onEditValue}
            onRenameKey={onRenameKey}
            onDelete={onDelete}
            readOnly
            query={query}
            matches={matches}
            reveal={reveal}
            depth={depth + 1}
          />
        </div>
      )}

      {expanded && (
        <div className="tv-children">
          {shown.map(([seg, child]) => (
            <TreeNode
              key={String(seg)}
              value={child}
              written={writtenNumber(value, seg)}
              segments={[...segments, seg]}
              label={seg}
              isExpanded={isExpanded}
              onToggle={onToggle}
              onCopyValue={onCopyValue}
              onCopyPath={onCopyPath}
              onEditValue={onEditValue}
              onRenameKey={onRenameKey}
              onDelete={onDelete}
              readOnly={readOnly}
              query={query}
              matches={matches}
              reveal={reveal}
              depth={depth + 1}
            />
          ))}
          {shown.length < entries.length && (
            <button type="button" className="btn tv-more" onClick={() => setLimit((n) => n + CHILD_STEP)}>
              Show {Math.min(CHILD_STEP, entries.length - limit).toLocaleString()} more of{" "}
              {entries.length.toLocaleString()}
            </button>
          )}
          <div className="tv-closing" aria-hidden="true">
            {isArray ? "]" : "}"}
          </div>
        </div>
      )}
    </div>
  );
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <rect x="5" y="5" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3 11V4a1 1 0 011-1h7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 8.5h5.6l.7-8.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PathIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <circle cx="4" cy="8" r="1.6" fill="currentColor" />
      <circle cx="8" cy="8" r="1.6" fill="currentColor" />
      <circle cx="12" cy="8" r="1.6" fill="currentColor" />
    </svg>
  );
}

export const TreeNode = memo(TreeNodeImpl);
