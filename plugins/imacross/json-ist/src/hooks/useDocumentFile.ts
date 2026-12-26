import { useCallback, useEffect, useRef, useState } from "react";
import { socode, type SocodeContent, type SocodeSession } from "../host/socode";
import { mergeJsonText } from "../utils/merge3";

/** Edits wait this long before they reach SOCode (it rate-limits edits). */
const EDIT_DEBOUNCE_MS = 300;

function decode(content: SocodeContent): string {
  return content.kind === "text" ? content.text : new TextDecoder().decode(content.bytes);
}

function encode(text: string): SocodeContent {
  return { kind: "text", text };
}

export interface DocumentFile {
  /** False until SOCode has sent the file's content. */
  ready: boolean;
  content: string;
  readOnly: boolean;
  setContent: (next: string) => void;
}

/**
 * The file SOCode opened this editor for. Inactive (and inert) on the website.
 */
export function useDocumentFile(enabled: boolean): DocumentFile {
  const [ready, setReady] = useState(false);
  const [content, setContentState] = useState("");
  const [readOnly, setReadOnly] = useState(false);
  const sessionRef = useRef<SocodeSession<string> | null>(null);

  useEffect(() => {
    if (!enabled || !socode) return;
    let disposed = false;
    let session: SocodeSession<string> | null = null;
    let subscription: { dispose(): void } | null = null;

    socode.document
      .session<string>({ decode, encode, merge: mergeJsonText, debounceMs: EDIT_DEBOUNCE_MS })
      .then((s) => {
        if (disposed) {
          s.dispose();
          return;
        }
        session = s;
        sessionRef.current = s;
        setContentState(s.value);
        setReadOnly(s.readOnly);
        setReady(true);
        // The file changed elsewhere (agent, git, another editor) or was merged.
        subscription = s.onReplace((next) => {
          setContentState(next);
          setReadOnly(s.readOnly);
        });
      })
      .catch((error: unknown) => console.error("SOCode document session failed", error));

    return () => {
      disposed = true;
      subscription?.dispose();
      if (session) {
        // Hand over pending edits before letting go of the session.
        void session.flush().finally(() => session?.dispose());
      }
      sessionRef.current = null;
    };
  }, [enabled]);

  const setContent = useCallback((next: string) => {
    const session = sessionRef.current;
    if (!session || session.readOnly) return;
    setContentState(next);
    if (next !== session.value) session.change(next);
  }, []);

  return { ready, content, readOnly, setContent };
}
