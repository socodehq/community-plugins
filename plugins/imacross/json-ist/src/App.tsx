import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Header } from "./components/Header";
import { TabBar } from "./components/TabBar";
import { EditorToolbar, TreeToolbar, ViewSwitch, type PaneView } from "./components/Toolbar";
import { TableView, isTabular } from "./components/TableView";
import { ColumnsView } from "./components/ColumnsView";
import { DiffView } from "./components/DiffView";
import { Base64ImageView } from "./components/Base64ImageView";
import { TextToolsView } from "./components/TextToolsView";
import { Editor } from "./components/Editor";
import { SearchBar } from "./components/SearchBar";
import { StatusBar } from "./components/StatusBar";
import { TreeView } from "./components/TreeView";
import { EmptyState, ErrorState } from "./components/Placeholders";
import { useTheme } from "./hooks/useTheme";
import { useTabs } from "./hooks/useTabs";
import { useDocumentFile } from "./hooks/useDocumentFile";
import { FILE_MODE } from "./host/socode";
import { useDebounce } from "./hooks/useDebounce";
import { useToast } from "./hooks/useToast";
import {
  computeStats,
  formatJson,
  parseJson,
  type JsonValue,
} from "./utils/json";
import {
  buildSearchIndex,
  collectContainerKeys,
  collectKeysToDepth,
} from "./utils/tree";
import { evalJsonPath, getAtPath, isJsonPathQuery } from "./utils/jsonpath";
import { typedValue } from "./utils/edit";
import { indentOf, layOut, removeValues, renameMember, setValues } from "./utils/source";
import { pathKey, type PathSegment } from "./utils/path";
import { BulkBar } from "./components/BulkBar";
import { ConvertMenu } from "./components/ConvertMenu";
import { copyToClipboard } from "./utils/clipboard";
import {
  downloadJson,
  dragHasFiles,
  filesFromDrop,
  pickJsonFiles,
  readFiles,
} from "./utils/file";
import { SAMPLE_JSON_STRING } from "./utils/sample";

type MobilePane = "editor" | "tree";
type ViewMode = "edit" | "diff" | "image" | "text";

const SPLIT_STORAGE_KEY = "jsonist:split";
const SPLIT_MIN = 25;
const SPLIT_MAX = 75;

/** A file keeps its own indentation; pasted text gets two spaces. */
const layoutIndent = (text: string): string => (FILE_MODE && indentOf(text)) || "  ";

export function App() {
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const {
    tabs,
    activeId,
    activeTab,
    selectTab,
    addTab,
    addTabsWithContent,
    closeTab,
    moveTab,
    renameTab,
    updateActiveContent,
    saveNow,
    clearStorage,
  } = useTabs({ persist: !FILE_MODE });
  // Inside SOCode the document is the file SOCode opened, not a saved tab.
  const file = useDocumentFile(FILE_MODE);

  const input = FILE_MODE ? file.content : activeTab.content;
  const setInput = FILE_MODE ? file.setContent : updateActiveContent;

  const [rawQuery, setRawQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [mobilePane, setMobilePane] = useState<MobilePane>("editor");
  const [viewMode, setViewMode] = useState<ViewMode>("edit");
  const [paneView, setPaneView] = useState<PaneView>("tree");

  const debouncedInput = useDebounce(input, 200);
  const debouncedQuery = useDebounce(rawQuery, 180);

  // ---- Resizable split between the editor and tree panes ----
  const [split, setSplit] = useState<number>(() => {
    try {
      const n = Number(window.localStorage.getItem(SPLIT_STORAGE_KEY));
      return Number.isFinite(n) && n >= SPLIT_MIN && n <= SPLIT_MAX ? n : 50;
    } catch {
      return 50;
    }
  });
  const panelsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(SPLIT_STORAGE_KEY, String(split));
    } catch {
      // Storage unavailable — the split just won't persist.
    }
  }, [split]);

  const setSplitFromPointer = useCallback((clientX: number) => {
    const rect = panelsRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, pct)));
  }, []);

  const isEmpty = input.trim().length === 0;

  // Parse the debounced input once; everything downstream reads from this.
  const parseResult = useMemo(() => parseJson(debouncedInput), [debouncedInput]);
  const data: JsonValue | null = parseResult.ok ? parseResult.value : null;

  const stats = useMemo(
    () => (parseResult.ok ? computeStats(debouncedInput, parseResult.value) : undefined),
    [parseResult, debouncedInput],
  );

  // Reset the tree to a sensible default whenever the document content changes.
  const lastSig = useRef<string | null>(null);

  // Each tab gets its own search query and tree state.
  useEffect(() => {
    setRawQuery("");
    lastSig.current = null;
  }, [activeId]);

  useEffect(() => {
    if (!parseResult.ok) return;
    if (lastSig.current !== debouncedInput) {
      lastSig.current = debouncedInput;
      setExpanded(collectKeysToDepth(parseResult.value, 1));
    }
  }, [debouncedInput, parseResult]);

  // `$`-prefixed queries switch the search box into JSONPath mode.
  const jsonPathMode = isJsonPathQuery(rawQuery);
  const jsonPathResult = useMemo(
    () =>
      data !== null && isJsonPathQuery(debouncedQuery)
        ? evalJsonPath(data, debouncedQuery)
        : null,
    [data, debouncedQuery],
  );

  const searchIndex = useMemo(() => {
    const empty = { matches: new Set<string>(), expand: new Set<string>(), count: 0 };
    if (data === null) return empty;
    if (isJsonPathQuery(debouncedQuery)) {
      if (!jsonPathResult || !jsonPathResult.ok) return empty;
      const matches = new Set<string>();
      const expand = new Set<string>();
      for (const path of jsonPathResult.paths) {
        matches.add(pathKey(path));
        for (let i = 0; i < path.length; i++) expand.add(pathKey(path.slice(0, i)));
      }
      return { matches, expand, count: jsonPathResult.paths.length };
    }
    return buildSearchIndex(data, debouncedQuery);
  }, [data, debouncedQuery, jsonPathResult]);

  // When searching, force-open ancestors of matches on top of user expansions.
  const effectiveExpanded = useMemo(() => {
    if (!debouncedQuery.trim()) return expanded;
    return new Set<string>([...expanded, ...searchIndex.expand]);
  }, [expanded, searchIndex, debouncedQuery]);

  const handleToggle = useCallback((key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  // ---- Toolbar actions ----
  const handleFormat = useCallback(() => {
    const result = parseJson(input);
    if (result.ok) {
      setInput(layOut(input, layoutIndent(input)));
      notify("Formatted");
    } else {
      notify(result.message, "error");
    }
  }, [input, setInput, notify]);

  const handleMinify = useCallback(() => {
    const result = parseJson(input);
    if (result.ok) {
      setInput(layOut(input, ""));
      notify("Minified");
    } else {
      notify(result.message, "error");
    }
  }, [input, setInput, notify]);

  const handleSort = useCallback(() => {
    const result = parseJson(input);
    if (result.ok) {
      setInput(layOut(input, layoutIndent(input), true));
      notify("Keys sorted");
    } else {
      notify(result.message, "error");
    }
  }, [input, setInput, notify]);

  const handleExpandAll = useCallback(() => {
    if (data !== null) setExpanded(collectContainerKeys(data));
  }, [data]);

  const handleCollapseAll = useCallback(() => {
    setExpanded(new Set());
  }, []);

  const handleCopy = useCallback(async () => {
    if (data === null) return;
    const ok = await copyToClipboard(formatJson(data, 2));
    notify(ok ? "JSON copied" : "Copy failed", ok ? "success" : "error");
  }, [data, notify]);

  const handleClear = useCallback(() => {
    setInput("");
    setRawQuery("");
    lastSig.current = null;
    notify("Cleared");
  }, [setInput, notify]);

  const handleSave = useCallback(() => {
    const ok = saveNow();
    notify(
      ok ? "Tabs saved to browser storage" : "Save failed — storage unavailable",
      ok ? "success" : "error",
    );
  }, [saveNow, notify]);

  const handleClearStorage = useCallback(() => {
    const ok = window.confirm(
      "Delete all saved tabs from this browser? This removes every tab and its content.",
    );
    if (!ok) return;
    clearStorage();
    setRawQuery("");
    lastSig.current = null;
    notify("Saved tabs cleared");
  }, [clearStorage, notify]);

  const handleSample = useCallback(() => {
    setInput(SAMPLE_JSON_STRING);
    setMobilePane("tree");
    notify("Sample loaded");
  }, [setInput, notify]);

  // ---- Tree editing ----
  // Edits change the text itself, so everything around them stays as written.
  // They read it through refs so the callbacks stay stable and memoized
  // TreeNodes don't re-render on every parse.
  const dataRef = useRef<JsonValue | null>(null);
  dataRef.current = data;
  // The text the tree shows: while newer typing waits to be parsed, the paths
  // of the tree may not fit it.
  const inputRef = useRef(input);
  inputRef.current = input;
  const shownRef = useRef(debouncedInput);
  shownRef.current = debouncedInput;

  /** Change the text for the tree, keeping the expansion. */
  const applyEdit = useCallback(
    (change: (text: string) => string | null, message: string, failed?: string) => {
      const text = inputRef.current;
      if (dataRef.current === null || text !== shownRef.current) return;
      const next = change(text);
      if (next === null) {
        if (failed) notify(failed, "error");
        return;
      }
      if (next === text) return;
      lastSig.current = next; // suppress the depth-1 expansion reset
      setInput(next);
      notify(message);
    },
    [setInput, notify],
  );

  const handleEditValue = useCallback(
    (segments: PathSegment[], raw: string) =>
      applyEdit((text) => setValues(text, [segments], typedValue(raw)), "Value updated"),
    [applyEdit],
  );

  const handleRenameKey = useCallback(
    (segments: PathSegment[], newKey: string) =>
      applyEdit(
        (text) => renameMember(text, segments, newKey),
        "Key renamed",
        "Rename failed — a key with that name already exists",
      ),
    [applyEdit],
  );

  const handleDeleteNode = useCallback(
    (segments: PathSegment[]) =>
      applyEdit((text) => removeValues(text, [segments]), "Node deleted (undo in the editor)"),
    [applyEdit],
  );

  // ---- Bulk edit over JSONPath matches ----
  const bulkPaths = jsonPathResult?.ok ? jsonPathResult.paths : [];

  const handleBulkSet = useCallback(
    (raw: string) =>
      applyEdit((text) => setValues(text, bulkPaths, typedValue(raw)), `Set ${bulkPaths.length} nodes`),
    [applyEdit, bulkPaths],
  );

  const handleBulkMask = useCallback(() => {
    const root = dataRef.current;
    if (root === null || bulkPaths.length === 0) return;
    // Only primitives are masked — replacing whole objects would destroy shape.
    const primitives = bulkPaths.filter((p) => {
      const v = getAtPath(root, p);
      return v !== undefined && (v === null || typeof v !== "object");
    });
    if (primitives.length === 0) {
      notify("No primitive values among matches", "error");
      return;
    }
    applyEdit((text) => setValues(text, primitives, '"***"'), `Masked ${primitives.length} values`);
  }, [applyEdit, bulkPaths, notify]);

  const handleBulkDelete = useCallback(
    () =>
      applyEdit((text) => removeValues(text, bulkPaths), `Deleted ${bulkPaths.length} nodes (undo in the editor)`),
    [applyEdit, bulkPaths],
  );

  // ---- File import / export ----
  const importFiles = useCallback(
    (files: Array<{ title: string; content: string }>) => {
      if (files.length === 0) return;
      addTabsWithContent(files);
      setViewMode("edit");
      notify(files.length === 1 ? `Opened ${files[0].title}` : `Opened ${files.length} files`);
    },
    [addTabsWithContent, notify],
  );

  const handleOpen = useCallback(() => {
    pickJsonFiles().then(importFiles, (err: unknown) => {
      notify(err instanceof Error ? err.message : "Could not read file", "error");
    });
  }, [importFiles, notify]);

  const handleDownload = useCallback(() => {
    if (input.trim().length === 0) return;
    downloadJson(activeTab.title, input);
    notify("Downloaded");
  }, [input, activeTab.title, notify]);

  // ---- Repair (jsonrepair is lazy-loaded — costs nothing until first use) ----
  const handleRepair = useCallback(async () => {
    try {
      const { jsonrepair } = await import("jsonrepair");
      const repaired = jsonrepair(input);
      const result = parseJson(repaired);
      if (!result.ok) throw new Error(result.message);
      setInput(layOut(repaired, layoutIndent(input)));
      notify("JSON repaired");
    } catch {
      notify("Could not repair this input", "error");
    }
  }, [input, setInput, notify]);

  // ---- Drag & drop import ----
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);

  useEffect(() => {
    if (FILE_MODE) return;
    const onDragEnter = (e: DragEvent) => {
      if (!dragHasFiles(e.dataTransfer)) return;
      dragDepth.current += 1;
      setDragOver(true);
    };
    const onDragLeave = (e: DragEvent) => {
      if (!dragHasFiles(e.dataTransfer)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragOver(false);
    };
    const onDragOver = (e: DragEvent) => {
      if (dragHasFiles(e.dataTransfer)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      dragDepth.current = 0;
      setDragOver(false);
      if (!e.dataTransfer || !dragHasFiles(e.dataTransfer)) return;
      e.preventDefault();
      const files = filesFromDrop(e.dataTransfer);
      if (files.length === 0) {
        notify("Drop .json, .jsonl or .txt files", "error");
        return;
      }
      readFiles(files).then(importFiles, (err: unknown) => {
        notify(err instanceof Error ? err.message : "Could not read file", "error");
      });
    };
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [importFiles, notify]);

  // ---- Keyboard shortcuts ----
  useEffect(() => {
    // Inside SOCode, ⌘S saves the file and opening files is SOCode's job.
    if (FILE_MODE) return;
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (viewMode === "edit") handleFormat();
      } else if (mod && e.key.toLowerCase() === "o") {
        e.preventDefault();
        handleOpen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleFormat, handleOpen, viewMode]);

  const disabled = isEmpty || !parseResult.ok;

  return (
    <div className={`app${FILE_MODE ? " app--file" : ""}`}>
      {!FILE_MODE && (
        <Header
          theme={theme}
          onToggleTheme={toggleTheme}
          view={viewMode}
          onSelectView={setViewMode}
        />
      )}

      {viewMode === "diff" ? (
        <DiffView tabs={tabs} theme={theme} seed={activeTab.content} />
      ) : viewMode === "image" ? (
        <Base64ImageView seed={activeTab.content} />
      ) : viewMode === "text" ? (
        <TextToolsView seed={activeTab.content} />
      ) : (
        <>
      {!FILE_MODE && (
        <TabBar
          tabs={tabs}
          activeId={activeId}
          onSelect={selectTab}
          onAdd={addTab}
          onClose={closeTab}
          onReorder={moveTab}
          onRename={renameTab}
          onSave={handleSave}
          onClearStorage={handleClearStorage}
        />
      )}

      <div className="mobile-tabs" role="tablist" aria-label="Switch panel">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "editor"}
          className={`mobile-tab${mobilePane === "editor" ? " is-active" : ""}`}
          onClick={() => setMobilePane("editor")}
        >
          Editor
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "tree"}
          className={`mobile-tab${mobilePane === "tree" ? " is-active" : ""}`}
          onClick={() => setMobilePane("tree")}
        >
          Tree
        </button>
      </div>

      <main
        className="panels"
        ref={panelsRef}
        style={{ "--split": `${split}%` } as CSSProperties}
      >
        <section
          className={`panel panel--editor${mobilePane === "editor" ? " is-active" : ""}`}
          aria-label="JSON editor"
        >
          <EditorToolbar
            onFormat={handleFormat}
            onMinify={handleMinify}
            onSort={handleSort}
            onRepair={handleRepair}
            onCopy={handleCopy}
            onOpen={FILE_MODE ? undefined : handleOpen}
            onDownload={FILE_MODE ? undefined : handleDownload}
            onSample={FILE_MODE ? undefined : handleSample}
            onClear={handleClear}
            readOnly={FILE_MODE && file.readOnly}
            disabled={disabled}
            hasContent={!isEmpty}
            invalid={!isEmpty && !parseResult.ok}
            convertSlot={
              <ConvertMenu
                input={input}
                data={data}
                title={activeTab.title}
                onReplace={setInput}
                canDownload={!FILE_MODE}
              />
            }
          />
          <Editor
            key={activeId}
            value={input}
            onChange={setInput}
            readOnly={FILE_MODE && file.readOnly}
            theme={theme}
            errorLine={!parseResult.ok ? parseResult.line : undefined}
            errorColumn={!parseResult.ok ? parseResult.column : undefined}
            errorMessage={!parseResult.ok && !isEmpty ? parseResult.message : undefined}
          />
          <StatusBar
            valid={parseResult.ok}
            empty={isEmpty}
            errorMessage={!parseResult.ok ? parseResult.message : undefined}
            errorLine={!parseResult.ok ? parseResult.line : undefined}
            errorColumn={!parseResult.ok ? parseResult.column : undefined}
            stats={stats}
          />
        </section>

        <div
          className="panel-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panels"
          aria-valuenow={Math.round(split)}
          aria-valuemin={SPLIT_MIN}
          aria-valuemax={SPLIT_MAX}
          tabIndex={0}
          title="Drag to resize — double-click to reset"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            setSplitFromPointer(e.clientX);
          }}
          onDoubleClick={() => setSplit(50)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setSplit((s) => Math.max(SPLIT_MIN, s - 2));
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              setSplit((s) => Math.min(SPLIT_MAX, s + 2));
            }
          }}
        />

        <section
          className={`panel panel--tree${mobilePane === "tree" ? " is-active" : ""}`}
          aria-label="JSON tree"
        >
          <div className="panel-toolbar panel-toolbar--tree">
            <ViewSwitch
              view={paneView}
              onChange={setPaneView}
              tableEnabled={isTabular(data)}
              disabled={disabled}
            />
            <div className="toolbar-divider" aria-hidden="true" />
            <SearchBar
              value={rawQuery}
              onChange={setRawQuery}
              matchCount={searchIndex.count}
              disabled={data === null}
              jsonPathMode={jsonPathMode}
              queryError={
                jsonPathResult && !jsonPathResult.ok ? jsonPathResult.error : undefined
              }
            />
            <div className="toolbar-divider" aria-hidden="true" />
            <TreeToolbar
              onExpandAll={handleExpandAll}
              onCollapseAll={handleCollapseAll}
              disabled={disabled}
            />
          </div>
          {jsonPathMode && !(FILE_MODE && file.readOnly) && jsonPathResult?.ok && searchIndex.count > 0 && (
            <BulkBar
              matchCount={searchIndex.count}
              truncated={jsonPathResult.truncated}
              onSetValue={handleBulkSet}
              onMask={handleBulkMask}
              onDeleteAll={handleBulkDelete}
            />
          )}
          <div className="tree-scroll">
            {isEmpty ? (
              <EmptyState onSample={handleSample} />
            ) : !parseResult.ok ? (
              <ErrorState
                message={parseResult.message}
                line={parseResult.line}
                column={parseResult.column}
                onRepair={handleRepair}
              />
            ) : paneView === "table" && isTabular(parseResult.value) ? (
              <TableView data={parseResult.value} />
            ) : paneView === "columns" ? (
              <ColumnsView data={parseResult.value} />
            ) : (
              <TreeView
                data={parseResult.value}
                expanded={effectiveExpanded}
                onToggle={handleToggle}
                onEditValue={handleEditValue}
                onRenameKey={handleRenameKey}
                onDelete={handleDeleteNode}
                readOnly={FILE_MODE && file.readOnly}
                query={jsonPathMode ? "" : debouncedQuery}
                matches={searchIndex.matches}
                reveal={searchIndex.expand}
              />
            )}
          </div>
        </section>
      </main>
        </>
      )}

      {dragOver && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-overlay-card">
            <span className="drop-overlay-icon">{"{ }"}</span>
            <span>Drop JSON files to open them in new tabs</span>
          </div>
        </div>
      )}
    </div>
  );
}
