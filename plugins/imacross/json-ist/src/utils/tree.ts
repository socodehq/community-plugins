import type { JsonValue } from "./json";
import { writtenNumber } from "./numbers";
import { pathKey, type PathSegment } from "./path";

export type ValueType = "object" | "array" | "string" | "number" | "boolean" | "null";

export function getValueType(value: JsonValue): ValueType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value as ValueType;
}

export function isContainer(value: JsonValue): value is JsonValue[] | { [k: string]: JsonValue } {
  return value !== null && typeof value === "object";
}

/** Entries of a container as [keyOrIndex, childValue] pairs. */
export function childEntries(value: JsonValue): Array<[PathSegment, JsonValue]> {
  if (Array.isArray(value)) {
    return value.map((v, i) => [i, v] as [PathSegment, JsonValue]);
  }
  if (isContainer(value)) {
    return Object.entries(value);
  }
  return [];
}

/** All container path keys — used to expand the whole tree at once. */
export function collectContainerKeys(root: JsonValue): Set<string> {
  const keys = new Set<string>();
  const walk = (value: JsonValue, segments: PathSegment[]): void => {
    if (!isContainer(value)) return;
    keys.add(pathKey(segments));
    for (const [seg, child] of childEntries(value)) {
      walk(child, [...segments, seg]);
    }
  };
  walk(root, []);
  return keys;
}

/** Container keys down to a given depth (for the default expanded view). */
export function collectKeysToDepth(root: JsonValue, maxDepth: number): Set<string> {
  const keys = new Set<string>();
  const walk = (value: JsonValue, segments: PathSegment[], depth: number): void => {
    if (!isContainer(value) || depth > maxDepth) return;
    keys.add(pathKey(segments));
    for (const [seg, child] of childEntries(value)) {
      walk(child, [...segments, seg], depth + 1);
    }
  };
  walk(root, [], 0);
  return keys;
}

/**
 * Cheap check for strings that plausibly contain embedded JSON ("{...}" or
 * "[...]"). Scans only leading/trailing whitespace — no parsing, so it is safe
 * to run for every visible string node on every render.
 */
export function looksLikeEmbeddedJson(s: string): boolean {
  if (s.length < 2) return false;
  let i = 0;
  let j = s.length - 1;
  while (i < j && (s[i] === " " || s[i] === "\n" || s[i] === "\t" || s[i] === "\r")) i++;
  while (j > i && (s[j] === " " || s[j] === "\n" || s[j] === "\t" || s[j] === "\r")) j--;
  const first = s[i];
  const last = s[j];
  return (first === "{" && last === "}") || (first === "[" && last === "]");
}

function primitiveToSearchString(value: JsonValue): string {
  if (value === null) return "null";
  return String(value);
}

export interface SearchIndex {
  /** Path keys whose own key or primitive value matches the query. */
  matches: Set<string>;
  /** Container path keys that must be open to reveal the matches. */
  expand: Set<string>;
  count: number;
}

/**
 * Walk the tree collecting nodes whose key (object member) or primitive value
 * contains the query (case-insensitive), plus every ancestor container so the
 * matches can be revealed.
 */
export function buildSearchIndex(root: JsonValue, rawQuery: string): SearchIndex {
  const query = rawQuery.trim().toLowerCase();
  const matches = new Set<string>();
  const expand = new Set<string>();
  if (!query) return { matches, expand, count: 0 };

  const walk = (
    value: JsonValue,
    segments: PathSegment[],
    keyLabel: string | null,
    written?: string,
  ): void => {
    const key = pathKey(segments);
    let selfMatch = false;

    if (keyLabel !== null && keyLabel.toLowerCase().includes(query)) {
      selfMatch = true;
    }
    if (!isContainer(value) && (written ?? primitiveToSearchString(value)).toLowerCase().includes(query)) {
      selfMatch = true;
    }

    if (selfMatch) {
      matches.add(key);
      // Reveal every ancestor.
      for (let i = 0; i < segments.length; i++) {
        expand.add(pathKey(segments.slice(0, i)));
      }
    }

    if (isContainer(value)) {
      for (const [seg, child] of childEntries(value)) {
        const childLabel = typeof seg === "number" ? null : seg;
        walk(child, [...segments, seg], childLabel, writtenNumber(value, seg));
      }
    }
  };

  walk(root, [], null);
  return { matches, expand, count: matches.size };
}
