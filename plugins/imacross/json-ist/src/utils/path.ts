/**
 * JSON path utilities.
 *
 * Paths are represented as an array of segments where each segment is either an
 * object key (string) or an array index (number). We render them in the common
 * dot/bracket notation, e.g. `root.items[0].name`.
 */

export type PathSegment = string | number;

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function formatPath(segments: PathSegment[]): string {
  let out = "root";
  for (const seg of segments) {
    if (typeof seg === "number") {
      out += `[${seg}]`;
    } else if (IDENTIFIER.test(seg)) {
      out += `.${seg}`;
    } else {
      // Keys with spaces/special chars use bracket + quote notation.
      out += `[${JSON.stringify(seg)}]`;
    }
  }
  return out;
}

/** Stable string key for a path, used for expand/collapse state maps. */
export function pathKey(segments: PathSegment[]): string {
  return segments.map((s) => (typeof s === "number" ? `#${s}` : `.${s}`)).join("");
}
