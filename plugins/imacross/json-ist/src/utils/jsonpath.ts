/**
 * Minimal JSONPath evaluator — zero dependencies, built for the query bar.
 *
 * Supported syntax:
 *   $                      root
 *   $.key  /  $["key"]     child member
 *   $[0]   /  $[-1]        array index (negative counts from the end)
 *   $.*    /  $[*]         wildcard (all members / elements)
 *   $..key /  $..*         recursive descent
 *   $[?(@.a.b == 42)]      filter with ==, !=, >, >=, <, <=
 *   $[?(@.name)]           existence filter
 *   $[?(@ > 10)]           filter on the element itself
 *
 * Evaluation returns matched paths (segment arrays), capped so a runaway
 * wildcard can never freeze the tree.
 */

import type { JsonValue } from "./json";
import type { PathSegment } from "./path";
import { childEntries, isContainer } from "./tree";

const MAX_MATCHES = 2000;

type Op = "==" | "!=" | ">" | ">=" | "<" | "<=";

interface FilterExpr {
  /** Path after `@` ("" segments mean: compare the element itself). */
  path: PathSegment[];
  op?: Op;
  value?: JsonValue;
}

type Step =
  | { kind: "child"; name: string }
  | { kind: "index"; index: number }
  | { kind: "wildcard" }
  | { kind: "recursive"; name?: string }
  | { kind: "filter"; expr: FilterExpr };

export interface JsonPathSuccess {
  ok: true;
  paths: PathSegment[][];
  truncated: boolean;
}

export interface JsonPathFailure {
  ok: false;
  error: string;
}

export type JsonPathResult = JsonPathSuccess | JsonPathFailure;

/** Queries are routed to JSONPath when they start with `$`. */
export function isJsonPathQuery(query: string): boolean {
  return query.trimStart().startsWith("$");
}

export function getAtPath(root: JsonValue, path: PathSegment[]): JsonValue | undefined {
  let current: JsonValue = root;
  for (const seg of path) {
    if (Array.isArray(current) && typeof seg === "number") {
      if (seg < 0 || seg >= current.length) return undefined;
      current = current[seg];
    } else if (current !== null && typeof current === "object" && !Array.isArray(current)) {
      if (!(seg in current)) return undefined;
      current = (current as { [k: string]: JsonValue })[seg];
    } else {
      return undefined;
    }
  }
  return current;
}

const IDENT = /[A-Za-z0-9_$\-]/;

function parseLiteral(raw: string): { ok: true; value: JsonValue } | { ok: false } {
  const text = raw.trim();
  const single = text.match(/^'(.*)'$/s);
  if (single) return { ok: true, value: single[1] };
  try {
    return { ok: true, value: JSON.parse(text) as JsonValue };
  } catch {
    return { ok: false };
  }
}

function parseFilter(inner: string): FilterExpr | null {
  const m = inner.match(
    /^\?\(\s*@((?:\.[A-Za-z_$][\w$\-]*|\[\d+\]|\['[^']*'\]|\["[^"]*"\])*)\s*(?:(==|!=|>=|<=|>|<)\s*(.+?))?\s*\)$/s,
  );
  if (!m) return null;

  const path: PathSegment[] = [];
  const pathSrc = m[1];
  const segRe = /\.([A-Za-z_$][\w$\-]*)|\[(\d+)\]|\['([^']*)'\]|\["([^"]*)"\]/g;
  let seg: RegExpExecArray | null;
  while ((seg = segRe.exec(pathSrc)) !== null) {
    if (seg[1] !== undefined) path.push(seg[1]);
    else if (seg[2] !== undefined) path.push(Number(seg[2]));
    else path.push(seg[3] ?? seg[4]);
  }

  if (m[2] === undefined) return { path };
  const literal = parseLiteral(m[3]);
  if (!literal.ok) return null;
  return { path, op: m[2] as Op, value: literal.value };
}

function parseSteps(src: string): { ok: true; steps: Step[] } | { ok: false; error: string } {
  const s = src.trim();
  if (!s.startsWith("$")) return { ok: false, error: "Query must start with $" };

  const steps: Step[] = [];
  let i = 1;
  while (i < s.length) {
    const ch = s[i];
    if (ch === ".") {
      if (s[i + 1] === ".") {
        i += 2;
        if (s[i] === "*") {
          steps.push({ kind: "recursive" });
          i++;
        } else {
          let name = "";
          while (i < s.length && IDENT.test(s[i])) name += s[i++];
          if (!name) return { ok: false, error: "Expected a name after .." };
          steps.push({ kind: "recursive", name });
        }
      } else {
        i++;
        if (s[i] === "*") {
          steps.push({ kind: "wildcard" });
          i++;
        } else {
          let name = "";
          while (i < s.length && IDENT.test(s[i])) name += s[i++];
          if (!name) return { ok: false, error: "Expected a name after ." };
          steps.push({ kind: "child", name });
        }
      }
    } else if (ch === "[") {
      // Find the matching bracket, respecting quotes inside filters.
      let j = i + 1;
      let quote: string | null = null;
      while (j < s.length) {
        const c = s[j];
        if (quote) {
          if (c === quote && s[j - 1] !== "\\") quote = null;
        } else if (c === "'" || c === '"') {
          quote = c;
        } else if (c === "]") {
          break;
        }
        j++;
      }
      if (j >= s.length) return { ok: false, error: "Unclosed [" };
      const inner = s.slice(i + 1, j).trim();
      i = j + 1;

      if (inner === "*") {
        steps.push({ kind: "wildcard" });
      } else if (/^-?\d+$/.test(inner)) {
        steps.push({ kind: "index", index: Number(inner) });
      } else if (/^'.*'$/s.test(inner) || /^".*"$/s.test(inner)) {
        steps.push({ kind: "child", name: inner.slice(1, -1) });
      } else if (inner.startsWith("?(")) {
        const expr = parseFilter(inner);
        if (!expr) return { ok: false, error: "Invalid filter expression" };
        steps.push({ kind: "filter", expr });
      } else {
        return { ok: false, error: `Invalid selector [${inner}]` };
      }
    } else {
      return { ok: false, error: `Unexpected character "${ch}"` };
    }
  }
  return { ok: true, steps };
}

function compare(target: JsonValue | undefined, op: Op, value: JsonValue): boolean {
  if (op === "==") return target === value;
  if (op === "!=") return target !== value;
  if (typeof target === "number" && typeof value === "number") {
    if (op === ">") return target > value;
    if (op === ">=") return target >= value;
    if (op === "<") return target < value;
    return target <= value;
  }
  if (typeof target === "string" && typeof value === "string") {
    if (op === ">") return target > value;
    if (op === ">=") return target >= value;
    if (op === "<") return target < value;
    return target <= value;
  }
  return false;
}

function matchesFilter(candidate: JsonValue, expr: FilterExpr): boolean {
  const target = expr.path.length === 0 ? candidate : getAtPath(candidate, expr.path);
  if (expr.op === undefined) return target !== undefined;
  if (target === undefined) return false;
  return compare(target, expr.op, expr.value as JsonValue);
}

interface Node {
  v: JsonValue;
  p: PathSegment[];
}

/** Every node strictly below `root` (children, grandchildren, …). */
function collectDescendants(root: Node, out: Node[]): void {
  if (!isContainer(root.v)) return;
  for (const [seg, child] of childEntries(root.v)) {
    const node = { v: child, p: [...root.p, seg] };
    out.push(node);
    collectDescendants(node, out);
  }
}

export function evalJsonPath(root: JsonValue, query: string): JsonPathResult {
  const parsed = parseSteps(query);
  if (!parsed.ok) return parsed;

  let current: Node[] = [{ v: root, p: [] }];
  let truncated = false;

  for (const step of parsed.steps) {
    const next: Node[] = [];
    outer: for (const node of current) {
      switch (step.kind) {
        case "child": {
          const { v, p } = node;
          if (v !== null && typeof v === "object" && !Array.isArray(v) && step.name in v) {
            next.push({ v: (v as { [k: string]: JsonValue })[step.name], p: [...p, step.name] });
          }
          break;
        }
        case "index": {
          if (Array.isArray(node.v)) {
            const idx = step.index < 0 ? node.v.length + step.index : step.index;
            if (idx >= 0 && idx < node.v.length) {
              next.push({ v: node.v[idx], p: [...node.p, idx] });
            }
          }
          break;
        }
        case "wildcard": {
          for (const [seg, child] of childEntries(node.v)) {
            next.push({ v: child, p: [...node.p, seg] });
            if (next.length >= MAX_MATCHES) {
              truncated = true;
              break outer;
            }
          }
          break;
        }
        case "recursive": {
          const all: Node[] = [];
          collectDescendants(node, all);
          for (const desc of all) {
            if (step.name === undefined || desc.p[desc.p.length - 1] === step.name) {
              next.push(desc);
              if (next.length >= MAX_MATCHES) {
                truncated = true;
                break outer;
              }
            }
          }
          break;
        }
        case "filter": {
          for (const [seg, child] of childEntries(node.v)) {
            if (matchesFilter(child, step.expr)) {
              next.push({ v: child, p: [...node.p, seg] });
              if (next.length >= MAX_MATCHES) {
                truncated = true;
                break outer;
              }
            }
          }
          break;
        }
      }
    }
    current = next;
    if (current.length === 0) break;
  }

  return { ok: true, paths: current.map((n) => n.p), truncated };
}
