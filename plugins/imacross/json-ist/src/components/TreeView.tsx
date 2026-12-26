import { useCallback } from "react";
import type { JsonValue } from "../utils/json";
import { formatJson } from "../utils/json";
import { formatPath, type PathSegment } from "../utils/path";
import { TreeNode } from "./TreeNode";
import { useToast } from "../hooks/useToast";
import { copyToClipboard } from "../utils/clipboard";

interface TreeViewProps {
  data: JsonValue;
  expanded: Set<string>;
  onToggle: (key: string) => void;
  onEditValue: (segments: PathSegment[], raw: string) => void;
  onRenameKey: (segments: PathSegment[], newKey: string) => void;
  onDelete: (segments: PathSegment[]) => void;
  /** The document cannot be changed. */
  readOnly?: boolean;
  query: string;
  matches: Set<string>;
  reveal: Set<string>;
}

export function TreeView({
  data,
  expanded,
  onToggle,
  onEditValue,
  onRenameKey,
  onDelete,
  readOnly = false,
  query,
  matches,
  reveal,
}: TreeViewProps) {
  const { notify } = useToast();

  const isExpanded = useCallback((key: string) => expanded.has(key), [expanded]);

  const handleCopyValue = useCallback(
    async (value: JsonValue, written?: string) => {
      const text =
        typeof value === "object" && value !== null
          ? formatJson(value)
          : value === null
            ? "null"
            : (written ?? String(value));
      const ok = await copyToClipboard(text);
      notify(ok ? "Value copied" : "Copy failed", ok ? "success" : "error");
    },
    [notify],
  );

  const handleCopyPath = useCallback(
    async (segments: PathSegment[]) => {
      const ok = await copyToClipboard(formatPath(segments));
      notify(ok ? "Path copied" : "Copy failed", ok ? "success" : "error");
    },
    [notify],
  );

  return (
    <div className="treeview" role="tree" aria-label="JSON tree">
      <TreeNode
        value={data}
        segments={[]}
        label={null}
        isExpanded={isExpanded}
        onToggle={onToggle}
        onCopyValue={handleCopyValue}
        onCopyPath={handleCopyPath}
        onEditValue={onEditValue}
        onRenameKey={onRenameKey}
        onDelete={onDelete}
        readOnly={readOnly}
        query={query}
        matches={matches}
        reveal={reveal}
        depth={0}
      />
    </div>
  );
}
