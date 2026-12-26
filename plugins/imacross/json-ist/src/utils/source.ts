/**
 * The text of a JSON document with the places of its values, so an edit can
 * change one of them and leave every other character as it was: numbers too
 * long for a double, the order of keys, the indentation.
 *
 * Every function here expects text that JSON.parse accepts.
 */

import type { PathSegment } from "./path";

export interface SourceNode {
  start: number;
  end: number;
  /** For objects, in the order written; a key can appear twice. */
  members?: SourceMember[];
  items?: SourceNode[];
}

export interface SourceMember {
  key: string;
  start: number;
  keyEnd: number;
  value: SourceNode;
}

const isSpace = (c: string) => c === " " || c === "\n" || c === "\r" || c === "\t";

export function parseSource(text: string): SourceNode {
  let at = 0;
  const space = () => {
    while (isSpace(text[at])) at++;
  };
  const string = () => {
    at++;
    while (text[at] !== '"') at += text[at] === "\\" ? 2 : 1;
    at++;
  };
  const value = (): SourceNode => {
    space();
    const start = at;
    const open = text[at];
    if (open === '"') {
      string();
      return { start, end: at };
    }
    if (open !== "{" && open !== "[") {
      while (at < text.length && !isSpace(text[at]) && !",]}".includes(text[at])) at++;
      return { start, end: at };
    }
    const close = open === "{" ? "}" : "]";
    const members: SourceMember[] = [];
    const items: SourceNode[] = [];
    at++;
    space();
    while (text[at] !== close) {
      if (open === "{") {
        const from = at;
        string();
        const keyEnd = at;
        space();
        at++; // the colon
        members.push({ key: JSON.parse(text.slice(from, keyEnd)) as string, start: from, keyEnd, value: value() });
      } else {
        items.push(value());
      }
      space();
      if (text[at] === ",") at++;
      space();
    }
    at++;
    return open === "{" ? { start, end: at, members } : { start, end: at, items };
  };
  return value();
}

/** The member a parsed document shows for `key`: the last one written. */
function member(node: SourceNode, key: string): SourceMember | undefined {
  const members = node.members ?? [];
  for (let i = members.length - 1; i >= 0; i--) if (members[i].key === key) return members[i];
  return undefined;
}

function nodeAt(root: SourceNode, path: PathSegment[]): SourceNode | undefined {
  let node: SourceNode | undefined = root;
  for (const segment of path) {
    if (!node) return undefined;
    node = typeof segment === "number" ? node.items?.[segment] : member(node, segment)?.value;
  }
  return node;
}

type Change = [start: number, end: number, text: string];

function apply(text: string, changes: Change[]): string {
  let out = "";
  let at = 0;
  for (const [start, end, by] of changes.sort((a, b) => a[0] - b[0])) {
    // Inside something that was already replaced or removed.
    if (start < at) continue;
    out += text.slice(at, start) + by;
    at = end;
  }
  return out + text.slice(at);
}

/** Puts `value`, which is JSON text, at every path. */
export function setValues(text: string, paths: PathSegment[][], value: string): string {
  const root = parseSource(text);
  return apply(
    text,
    paths.flatMap((path): Change[] => {
      const node = nodeAt(root, path);
      return node ? [[node.start, node.end, value]] : [];
    }),
  );
}

/** Removes what is at the paths, with the commas around it. The root stays. */
export function removeValues(text: string, paths: PathSegment[][]): string {
  const root = parseSource(text);
  const gone = new Map<SourceNode, Set<number>>();
  for (const path of paths) {
    const segment = path[path.length - 1];
    const parent = path.length > 0 ? nodeAt(root, path.slice(0, -1)) : undefined;
    if (!parent) continue;
    const at = gone.get(parent) ?? new Set<number>();
    gone.set(parent, at);
    if (typeof segment === "number") at.add(segment);
    // Every one with that key, or an earlier one would show up instead.
    else parent.members?.forEach((m, i) => m.key === segment && at.add(i));
  }
  const changes: Change[] = [];
  for (const [parent, at] of gone) {
    const parts = parent.items ?? (parent.members ?? []).map((m) => ({ start: m.start, end: m.value.end }));
    if (parts.every((_, i) => at.has(i))) {
      if (parts.length > 0) changes.push([parent.start + 1, parent.end - 1, ""]);
      continue;
    }
    let kept = false;
    parts.forEach((part, i) => {
      if (!at.has(i)) kept = true;
      else changes.push(kept ? [parts[i - 1].end, part.end, ""] : [part.start, parts[i + 1].start, ""]);
    });
  }
  // An outer removal starts first and covers the ones inside it.
  return apply(text, changes);
}

/** Renames the member at `path`; null when it is not one or the name is taken. */
export function renameMember(text: string, path: PathSegment[], name: string): string | null {
  const key = path[path.length - 1];
  const parent = path.length > 0 ? nodeAt(parseSource(text), path.slice(0, -1)) : undefined;
  if (typeof key !== "string" || !parent?.members || !member(parent, key) || member(parent, name)) return null;
  return apply(
    text,
    parent.members.filter((m) => m.key === key).map((m): Change => [m.start, m.keyEnd, JSON.stringify(name)]),
  );
}

function print(text: string, root: SourceNode, indent: string, sorted: boolean): string {
  const write = (node: SourceNode, margin: string): string => {
    const parts = node.members ?? node.items;
    if (!parts) return text.slice(node.start, node.end);
    const [open, close] = node.members ? "{}" : "[]";
    if (parts.length === 0) return open + close;
    const inner = margin + indent;
    const members = sorted && node.members ? [...node.members].sort((a, b) => a.key.localeCompare(b.key)) : node.members;
    const lines = members
      ? members.map((m) => `${text.slice(m.start, m.keyEnd)}:${indent ? " " : ""}${write(m.value, inner)}`)
      : (node.items ?? []).map((item) => write(item, inner));
    return indent
      ? `${open}\n${inner}${lines.join(`,\n${inner}`)}\n${margin}${close}`
      : open + lines.join(",") + close;
  };
  return write(root, "");
}

/** Lays the document out anew, on one line without `indent`; a last line break stays. */
export function layOut(text: string, indent: string, sorted = false): string {
  return print(text, parseSource(text), indent, sorted) + (/\n\s*$/.test(text) ? "\n" : "");
}

/** What one level is indented by, or "" for a document on one line. */
export function indentOf(text: string): string {
  return /[{[][ \t]*\r?\n([ \t]+)\S/.exec(text)?.[1] ?? "";
}
