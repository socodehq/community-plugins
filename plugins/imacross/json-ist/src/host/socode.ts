/**
 * SOCode plugin host detection and the slice of its document bridge we use.
 *
 * When json.ist runs as a SOCode custom editor, SOCode injects `window.socode`
 * before any page script. The file then belongs to SOCode (buffer, dirty
 * state, save, outside changes); the page only shows and edits its content.
 * On the website the object is absent and nothing here changes behavior.
 */

export type SocodeContent =
  | { kind: "text"; text: string }
  | { kind: "bytes"; bytes: ArrayBuffer };

export interface SocodeSession<T> {
  readonly value: T;
  readonly readOnly: boolean;
  change(next: T): void;
  flush(): Promise<void>;
  onReplace(listener: (next: T) => void): { dispose(): void };
  dispose(): void;
}

export interface SocodeSessionOptions<T> {
  decode: (content: SocodeContent) => T;
  encode: (value: T) => SocodeContent;
  merge?: (ancestor: T, outside: T, mine: T) => T;
  debounceMs?: number;
}

export interface SocodeApi {
  document: {
    session<T>(options: SocodeSessionOptions<T>): Promise<SocodeSession<T>>;
  };
}

function detect(): SocodeApi | null {
  if (typeof window === "undefined") return null;
  const api = (window as unknown as { socode?: SocodeApi }).socode;
  return api && typeof api.document?.session === "function" ? api : null;
}

/** The SOCode bridge, or null on the website. Fixed for the page's lifetime. */
export const socode: SocodeApi | null = detect();

/** True when the page is a SOCode file editor rather than the website. */
export const FILE_MODE = socode !== null;
