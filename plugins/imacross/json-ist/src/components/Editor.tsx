import { useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { json } from "@codemirror/lang-json";
import { EditorView } from "@codemirror/view";
import { lintGutter, setDiagnostics, type Diagnostic } from "@codemirror/lint";
import { useEffect, useRef } from "react";
import type { ReactCodeMirrorRef } from "@uiw/react-codemirror";
import type { Theme } from "../hooks/useTheme";
import { jsonistLight, jsonistDark } from "../styles/cmTheme";

interface EditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  theme: Theme;
  errorLine?: number;
  errorColumn?: number;
  errorMessage?: string;
}

export function Editor({
  value,
  onChange,
  readOnly = false,
  theme,
  errorLine,
  errorColumn,
  errorMessage,
}: EditorProps) {
  const ref = useRef<ReactCodeMirrorRef>(null);

  const extensions = useMemo(
    () => [json(), lintGutter(), EditorView.lineWrapping],
    [],
  );

  // Surface the parse error as a CodeMirror diagnostic (red underline + gutter).
  useEffect(() => {
    const view = ref.current?.view;
    if (!view) return;

    let diagnostics: Diagnostic[] = [];
    if (errorLine && errorMessage) {
      const lineCount = view.state.doc.lines;
      const safeLine = Math.min(Math.max(errorLine, 1), lineCount);
      const lineInfo = view.state.doc.line(safeLine);
      const from = Math.min(
        lineInfo.from + Math.max((errorColumn ?? 1) - 1, 0),
        lineInfo.to,
      );
      diagnostics = [
        {
          from,
          to: lineInfo.to,
          severity: "error",
          message: errorMessage,
        },
      ];
    }
    view.dispatch(setDiagnostics(view.state, diagnostics));
  }, [errorLine, errorColumn, errorMessage, value]);

  return (
    <div className="editor">
      <CodeMirror
        ref={ref}
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        theme={theme === "dark" ? jsonistDark : jsonistLight}
        extensions={extensions}
        height="100%"
        placeholder="Paste or type JSON here…"
        basicSetup={{
          lineNumbers: true,
          highlightActiveLine: true,
          highlightActiveLineGutter: true,
          foldGutter: true,
          bracketMatching: true,
          closeBrackets: true,
          autocompletion: false,
          highlightSelectionMatches: true,
          searchKeymap: true,
        }}
        aria-label="JSON input editor"
      />
    </div>
  );
}
