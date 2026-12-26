import { useEffect, useRef, useState } from "react";
import {
  convertFrom,
  convertTo,
  FORMAT_META,
  type ConvertFormat,
} from "../utils/convert";
import { formatJson, parseJson, type JsonValue } from "../utils/json";
import { copyToClipboard } from "../utils/clipboard";
import { downloadText } from "../utils/file";
import { useToast } from "../hooks/useToast";
import { CloseIcon, CopyIcon, DownloadIcon, SwapIcon } from "./Icons";

interface ConvertMenuProps {
  /** Raw editor text (used for From-X parsing). */
  input: string;
  /** Parsed document, when valid (used for To-X conversion). */
  data: JsonValue | null;
  /** Active tab title, used for download filenames. */
  title: string;
  /** Replace the editor document with converted JSON. */
  onReplace: (json: string) => void;
  /** False where downloads are closed (SOCode's plugin pages). */
  canDownload?: boolean;
}

interface Output {
  format: ConvertFormat;
  text: string;
}

const FORMATS: ConvertFormat[] = ["yaml", "csv", "toml"];

/** "Convert" dropdown: JSON → YAML/CSV/TOML opens a result panel; the From-X
 * actions parse the current editor text and replace it with JSON. */
export function ConvertMenu({
  input,
  data,
  title,
  onReplace,
  canDownload = true,
}: ConvertMenuProps) {
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [output, setOutput] = useState<Output | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // The toolbar clips its children (overflow-x: auto), so the menu uses
  // position:fixed coordinates captured from the button when it opens.
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) {
      setMenuPos({ top: rect.bottom + 6, left: Math.min(rect.left, window.innerWidth - 170) });
      setOpen(true);
    }
  };

  // Close the dropdown on outside click / Escape / scroll / resize.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    // Scrolling/resizing moves the anchor button — follow it instead of closing.
    const onScrollOrResize = () => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (rect) {
        setMenuPos({ top: rect.bottom + 6, left: Math.min(rect.left, window.innerWidth - 170) });
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onScrollOrResize);
    document.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onScrollOrResize);
      document.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open]);

  const handleTo = async (format: ConvertFormat) => {
    setOpen(false);
    if (data === null) {
      notify("Fix the JSON first", "error");
      return;
    }
    try {
      const text = await convertTo(format, data);
      setOutput({ format, text });
    } catch (err) {
      notify(err instanceof Error ? err.message : "Conversion failed", "error");
    }
  };

  const handleFrom = async (format: ConvertFormat) => {
    setOpen(false);
    if (input.trim().length === 0) {
      notify("Nothing to convert", "error");
      return;
    }
    try {
      const value = await convertFrom(format, input);
      // Round-trip guard: the converted value must serialize to valid JSON.
      const json = formatJson(value as JsonValue, 2);
      const check = parseJson(json);
      if (!check.ok) throw new Error("Conversion produced invalid JSON");
      onReplace(json);
      notify(`Converted from ${FORMAT_META[format].label}`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : `Not valid ${FORMAT_META[format].label}`,
        "error",
      );
    }
  };

  return (
    <>
      <div className="convert" ref={wrapRef}>
        <button
          type="button"
          className={`btn${open ? " is-active" : ""}`}
          onClick={toggleMenu}
          title="Convert to/from YAML, CSV, TOML"
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <SwapIcon />
          <span>Convert</span>
        </button>
        {open && menuPos && (
          <div
            className="convert-menu"
            role="menu"
            style={{ position: "fixed", top: menuPos.top, left: menuPos.left }}
          >
            <div className="convert-menu-label">JSON to</div>
            {FORMATS.map((f) => (
              <button key={`to-${f}`} type="button" className="convert-item" role="menuitem" onClick={() => handleTo(f)}>
                {FORMAT_META[f].label}
              </button>
            ))}
            <div className="convert-menu-label">to JSON</div>
            {FORMATS.map((f) => (
              <button key={`from-${f}`} type="button" className="convert-item" role="menuitem" onClick={() => handleFrom(f)}>
                from {FORMAT_META[f].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {output && (
        <div className="modal-backdrop" onClick={() => setOutput(null)}>
          <div
            className="modal"
            role="dialog"
            aria-label={`${FORMAT_META[output.format].label} output`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <h2 className="modal-title">{FORMAT_META[output.format].label}</h2>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    const ok = await copyToClipboard(output.text);
                    notify(ok ? "Copied" : "Copy failed", ok ? "success" : "error");
                  }}
                >
                  <CopyIcon />
                  <span>Copy</span>
                </button>
                {canDownload && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      const meta = FORMAT_META[output.format];
                      downloadText(title, output.text, meta.ext, meta.mime);
                      notify("Downloaded");
                    }}
                  >
                    <DownloadIcon />
                    <span>Download</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--icon"
                  onClick={() => setOutput(null)}
                  aria-label="Close"
                >
                  <CloseIcon />
                </button>
              </div>
            </div>
            <pre className="modal-body">{output.text}</pre>
          </div>
        </div>
      )}
    </>
  );
}
