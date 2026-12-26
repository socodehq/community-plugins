/**
 * JSON parsing, formatting and validation helpers.
 *
 * Native JSON.parse error messages vary across engines and rarely point at a
 * location. We enrich them with a best-effort line/column derived from the
 * character offset some engines include in the message.
 */

import { parseExact, stringifyExact } from "./numbers";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface ParseSuccess {
  ok: true;
  value: JsonValue;
}

export interface ParseError {
  ok: false;
  message: string;
  line?: number;
  column?: number;
  position?: number;
}

export type ParseResult = ParseSuccess | ParseError;

/** Convert a 0-based character offset into 1-based line/column. */
function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let column = 1;
  const max = Math.min(offset, text.length);
  for (let i = 0; i < max; i++) {
    if (text[i] === "\n") {
      line++;
      column = 1;
    } else {
      column++;
    }
  }
  return { line, column };
}

/** Try to pull a character offset out of a native parse error message. */
function extractPosition(message: string): number | undefined {
  // V8: "... at position 123" / "... at position 123 (line 4 column 5)"
  const posMatch = message.match(/at position (\d+)/i);
  if (posMatch) return Number(posMatch[1]);
  return undefined;
}

function extractLineColumn(message: string): { line?: number; column?: number } {
  const m = message.match(/line (\d+) column (\d+)/i);
  if (m) return { line: Number(m[1]), column: Number(m[2]) };
  return {};
}

export function parseJson(text: string): ParseResult {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { ok: false, message: "Input is empty." };
  }

  try {
    const value = parseExact(trimmed) as JsonValue;
    return { ok: true, value };
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);

    const position = extractPosition(rawMessage);
    const fromMessage = extractLineColumn(rawMessage);

    let line = fromMessage.line;
    let column = fromMessage.column;
    if (line === undefined && position !== undefined) {
      const lc = offsetToLineColumn(trimmed, position);
      line = lc.line;
      column = lc.column;
    }

    // Strip the noisy "in JSON at position N" tail for a cleaner headline.
    const message = rawMessage
      .replace(/^JSON\.parse: /, "")
      .replace(/ in JSON at position \d+.*/i, "")
      .replace(/ at position \d+.*/i, "")
      .trim();

    return {
      ok: false,
      message: message.charAt(0).toUpperCase() + message.slice(1) || "Invalid JSON.",
      line,
      column,
      position,
    };
  }
}

/** Pretty-print with the given indent (number of spaces or "\t"). */
export function formatJson(value: JsonValue, indent: number | "\t" = 2): string {
  return stringifyExact(value, indent);
}

/** Human-readable byte size. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface JsonStats {
  bytes: number;
  lines: number;
  keys: number;
  nodes: number;
  depth: number;
}

/** Compute lightweight stats for the status bar. */
export function computeStats(text: string, value: JsonValue): JsonStats {
  let keys = 0;
  let nodes = 0;
  let depth = 0;

  const walk = (node: JsonValue, level: number): void => {
    nodes++;
    depth = Math.max(depth, level);
    if (Array.isArray(node)) {
      for (const item of node) walk(item, level + 1);
    } else if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node)) {
        keys++;
        walk(node[key], level + 1);
      }
    }
  };
  walk(value, 1);

  return {
    bytes: new Blob([text]).size,
    lines: text.split("\n").length,
    keys,
    nodes,
    depth,
  };
}
