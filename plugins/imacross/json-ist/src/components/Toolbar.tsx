import {
  CollapseIcon,
  CopyIcon,
  DownloadIcon,
  ExpandIcon,
  FolderOpenIcon,
  FormatIcon,
  MinifyIcon,
  RepairIcon,
  SampleIcon,
  SortIcon,
  TrashIcon,
} from "./Icons";

interface EditorToolbarProps {
  onFormat: () => void;
  onMinify: () => void;
  onSort: () => void;
  onRepair: () => void;
  onCopy: () => void;
  /** Absent when files come from the host (SOCode), not the picker. */
  onOpen?: () => void;
  /** Absent when the host saves the file and downloads are closed. */
  onDownload?: () => void;
  /** Absent where the document is a file it would overwrite. */
  onSample?: () => void;
  onClear: () => void;
  /** The document cannot be changed: every rewriting action is off. */
  readOnly?: boolean;
  disabled: boolean;
  hasContent: boolean;
  /** Content exists but doesn't parse — the repair action targets this state. */
  invalid: boolean;
  /** Convert dropdown, rendered by the parent (needs document state). */
  convertSlot?: React.ReactNode;
}

/** Actions that read or rewrite the editor document — lives above the editor pane. */
export function EditorToolbar(props: EditorToolbarProps) {
  const {
    onFormat,
    onMinify,
    onSort,
    onRepair,
    onCopy,
    onOpen,
    onDownload,
    onSample,
    onClear,
    readOnly = false,
    hasContent,
    invalid,
    convertSlot,
  } = props;
  const disabled = props.disabled || readOnly;

  return (
    <div className="panel-toolbar" role="toolbar" aria-label="Editor actions">
      <div className="toolbar-group">
        <button type="button" className="btn" onClick={onFormat} disabled={disabled} title={onOpen ? "Format / beautify (Ctrl+S)" : "Format / beautify"}>
          <FormatIcon />
          <span>Format</span>
        </button>
        <button type="button" className="btn" onClick={onMinify} disabled={disabled} title="Minify">
          <MinifyIcon />
          <span>Minify</span>
        </button>
        <button type="button" className="btn" onClick={onSort} disabled={disabled} title="Sort keys A→Z">
          <SortIcon />
          <span>Sort keys</span>
        </button>
        {invalid && (
          <button type="button" className="btn btn--repair" onClick={onRepair} title="Fix broken JSON: trailing commas, single quotes, Python literals…">
            <RepairIcon />
            <span>Repair</span>
          </button>
        )}
      </div>

      <div className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group">
        {onOpen && (
          <button type="button" className="btn" onClick={onOpen} title="Open .json file(s) — or drag & drop anywhere">
            <FolderOpenIcon />
            <span>Open</span>
          </button>
        )}
        {onDownload && (
          <button type="button" className="btn" onClick={onDownload} disabled={!hasContent} title="Download as .json file">
            <DownloadIcon />
            <span>Download</span>
          </button>
        )}
        <button type="button" className="btn" onClick={onCopy} disabled={props.disabled} title="Copy formatted JSON">
          <CopyIcon />
          <span>Copy</span>
        </button>
        {onSample && (
          <button type="button" className="btn" onClick={onSample} disabled={readOnly} title="Load sample JSON">
            <SampleIcon />
            <span>Sample</span>
          </button>
        )}
        {convertSlot}
      </div>

      <div className="toolbar-group toolbar-group--end">
        <button type="button" className="btn btn--danger" onClick={onClear} disabled={!hasContent || readOnly} title="Clear input">
          <TrashIcon />
          <span>Clear</span>
        </button>
      </div>
    </div>
  );
}

export type PaneView = "tree" | "table" | "columns";

interface ViewSwitchProps {
  view: PaneView;
  onChange: (view: PaneView) => void;
  /** Table is only meaningful for array-of-objects documents. */
  tableEnabled: boolean;
  disabled: boolean;
}

/** Segmented control switching the right pane between tree / table / columns. */
export function ViewSwitch({ view, onChange, tableEnabled, disabled }: ViewSwitchProps) {
  const options: Array<{ key: PaneView; label: string; title: string; enabled: boolean }> = [
    { key: "tree", label: "Tree", title: "Tree view", enabled: true },
    { key: "table", label: "Table", title: tableEnabled ? "Table view" : "Table view (needs an array of objects)", enabled: tableEnabled },
    { key: "columns", label: "Columns", title: "Miller columns view", enabled: true },
  ];
  return (
    <div className="viewswitch" role="tablist" aria-label="Pane view">
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          role="tab"
          aria-selected={view === opt.key}
          className={`viewswitch-btn${view === opt.key ? " is-active" : ""}`}
          onClick={() => onChange(opt.key)}
          disabled={disabled || !opt.enabled}
          title={opt.title}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

interface TreeToolbarProps {
  onExpandAll: () => void;
  onCollapseAll: () => void;
  disabled: boolean;
}

/** Tree-only actions — rendered next to the search input above the tree pane. */
export function TreeToolbar({ onExpandAll, onCollapseAll, disabled }: TreeToolbarProps) {
  return (
    <div className="toolbar-group" role="toolbar" aria-label="Tree actions">
      <button
        type="button"
        className="btn btn--icon"
        onClick={onExpandAll}
        disabled={disabled}
        title="Expand all nodes"
        aria-label="Expand all nodes"
      >
        <ExpandIcon />
      </button>
      <button
        type="button"
        className="btn btn--icon"
        onClick={onCollapseAll}
        disabled={disabled}
        title="Collapse all nodes"
        aria-label="Collapse all nodes"
      >
        <CollapseIcon />
      </button>
    </div>
  );
}
