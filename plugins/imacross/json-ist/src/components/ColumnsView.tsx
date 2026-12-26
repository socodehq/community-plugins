import { useEffect, useMemo, useRef, useState } from "react";
import type { JsonValue } from "../utils/json";
import { formatJson } from "../utils/json";
import { writtenNumber } from "../utils/numbers";
import { formatPath, type PathSegment } from "../utils/path";
import { getAtPath } from "../utils/jsonpath";
import { childEntries, getValueType, isContainer } from "../utils/tree";
import { copyToClipboard } from "../utils/clipboard";
import { useToast } from "../hooks/useToast";

interface ColumnsViewProps {
  data: JsonValue;
}

const MAX_ENTRIES = 500;
const MAX_PREVIEW_CHARS = 20_000;

function entryPreview(value: JsonValue): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return `[${value.length}]`;
  if (typeof value === "object") return `{${Object.keys(value).length}}`;
  if (typeof value === "string") {
    return value.length > 40 ? `"${value.slice(0, 37)}…"` : `"${value}"`;
  }
  return String(value);
}

/** macOS Finder–style column navigation — an alternative to deep tree indenting. */
export function ColumnsView({ data }: ColumnsViewProps) {
  const { notify } = useToast();
  const [path, setPath] = useState<PathSegment[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // A new document invalidates the selection.
  useEffect(() => {
    setPath([]);
  }, [data]);

  // Columns: root entries, then entries of each selected container.
  const columns = useMemo(() => {
    const cols: Array<{ base: PathSegment[]; value: JsonValue }> = [];
    let cursor: JsonValue | undefined = data;
    let base: PathSegment[] = [];
    if (isContainer(data)) cols.push({ base, value: data });
    for (const seg of path) {
      cursor = getAtPath(data, [...base, seg]);
      if (cursor === undefined) break;
      base = [...base, seg];
      if (isContainer(cursor)) cols.push({ base, value: cursor });
    }
    return cols;
  }, [data, path]);

  const selected = path.length > 0 ? getAtPath(data, path) : undefined;
  const selectedWritten =
    path.length > 0 ? writtenNumber(getAtPath(data, path.slice(0, -1)), path[path.length - 1]) : undefined;
  const selectedIsLeaf = selected !== undefined && !isContainer(selected);

  // Keep the newest column in view.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [path]);

  const handleCopyValue = async (value: JsonValue) => {
    const text = isContainer(value) ? formatJson(value, 2) : (selectedWritten ?? String(value));
    const ok = await copyToClipboard(text);
    notify(ok ? "Value copied" : "Copy failed", ok ? "success" : "error");
  };

  const handleCopyPath = async () => {
    const ok = await copyToClipboard(formatPath(path));
    notify(ok ? "Path copied" : "Copy failed", ok ? "success" : "error");
  };

  if (!isContainer(data)) {
    return <div className="columnsview-empty">The document root is a single value — nothing to navigate.</div>;
  }

  return (
    <div className="columnsview" ref={scrollRef}>
      {columns.map((col, colIndex) => {
        const entries = childEntries(col.value);
        const shown = entries.length > MAX_ENTRIES ? entries.slice(0, MAX_ENTRIES) : entries;
        return (
          <div className="colv-col" key={colIndex}>
            {shown.map(([seg, child]) => {
              const isSelected =
                colIndex < path.length && path[colIndex] === seg &&
                col.base.every((s, i) => path[i] === s);
              const container = isContainer(child);
              return (
                <button
                  key={String(seg)}
                  type="button"
                  className={`colv-entry${isSelected ? " is-selected" : ""}`}
                  onClick={() => setPath([...col.base, seg])}
                >
                  <span className="colv-key">{String(seg)}</span>
                  <span className={`colv-preview colv-preview--${getValueType(child)}`}>
                    {writtenNumber(col.value, seg) ?? entryPreview(child)}
                  </span>
                  {container && <span className="colv-chevron" aria-hidden="true">›</span>}
                </button>
              );
            })}
            {entries.length > MAX_ENTRIES && (
              <div className="colv-truncated">+{(entries.length - MAX_ENTRIES).toLocaleString()} more</div>
            )}
          </div>
        );
      })}

      {selectedIsLeaf && (
        <div className="colv-col colv-col--detail">
          <div className="colv-detail-type">{getValueType(selected)}</div>
          <pre className="colv-detail-value">
            {(() => {
              const text = isContainer(selected) ? formatJson(selected, 2) : (selectedWritten ?? String(selected));
              return text.length > MAX_PREVIEW_CHARS ? `${text.slice(0, MAX_PREVIEW_CHARS)}…` : text;
            })()}
          </pre>
          <div className="colv-detail-path">{formatPath(path)}</div>
          <div className="colv-detail-actions">
            <button type="button" className="btn" onClick={() => handleCopyValue(selected)}>
              Copy value
            </button>
            <button type="button" className="btn" onClick={handleCopyPath}>
              Copy path
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
