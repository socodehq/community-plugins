/**
 * Format converters. YAML and TOML go through lazy-loaded libraries (they
 * cost nothing until first use); CSV is our own small RFC 4180 codec.
 */

import type { JsonValue } from "./json";
import { copyWritten, stringifyExact, writtenNumber } from "./numbers";

type JsonObject = { [k: string]: JsonValue };

function isObject(v: JsonValue): v is JsonObject {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

// ---- Flatten / unflatten (shared with the table view) ----

/** Flatten nested objects into dot-notation keys: {a:{b:1}} → {"a.b": 1}. */
export function flattenObject(value: JsonObject, prefix = ""): { [k: string]: JsonValue } {
  const out: { [k: string]: JsonValue } = {};
  for (const [key, child] of Object.entries(value)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (isObject(child)) {
      const inner = flattenObject(child, name);
      for (const [path, leaf] of Object.entries(inner)) {
        out[path] = leaf;
        copyWritten(inner, path, out, path);
      }
    } else {
      out[name] = child;
      copyWritten(value, key, out, name);
    }
  }
  return out;
}

/** Reverse of flattenObject: {"a.b": 1} → {a:{b:1}}. */
export function unflattenObject(flat: { [k: string]: JsonValue }): JsonObject {
  const out: JsonObject = {};
  for (const [path, value] of Object.entries(flat)) {
    const parts = path.split(".");
    let cursor: JsonObject = out;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!isObject(cursor[part])) cursor[part] = {};
      cursor = cursor[part] as JsonObject;
    }
    cursor[parts[parts.length - 1]] = value;
  }
  return out;
}

// ---- CSV ----

function csvEscape(cell: string): string {
  return /[",\n\r]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}

function cellText(value: JsonValue | undefined): string {
  if (value === undefined) return "";
  if (value === null) return "null";
  if (typeof value === "object") return stringifyExact(value);
  return String(value);
}

/** JSON → CSV. Requires an array root; objects are flattened to columns. */
export function toCsv(value: JsonValue): string {
  if (!Array.isArray(value)) {
    throw new Error("CSV export needs an array at the root");
  }
  // Primitive arrays become a single "value" column.
  if (value.every((item) => !isObject(item))) {
    return ["value", ...value.map((item, i) => csvEscape(writtenNumber(value, i) ?? cellText(item)))].join("\n");
  }

  const rows = value.map((item) => (isObject(item) ? flattenObject(item) : { value: item }));
  const columns: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        columns.push(key);
      }
    }
  }
  const lines = [columns.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(columns.map((c) => csvEscape(writtenNumber(row, c) ?? cellText(row[c]))).join(","));
  }
  return lines.join("\n");
}

/** Parse one CSV document into rows of cells (RFC 4180: quotes, embedded newlines). */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      cell += ch;
      i++;
    } else if (ch === '"') {
      inQuotes = true;
      i++;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
      i++;
    } else {
      cell += ch;
      i++;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

function coerceCsvCell(text: string): JsonValue {
  if (text === "") return "";
  if (text === "null") return null;
  if (text === "true") return true;
  if (text === "false") return false;
  if (/^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(text)) return Number(text);
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      return JSON.parse(text) as JsonValue;
    } catch {
      return text;
    }
  }
  return text;
}

/** CSV → JSON: first row is the header, dot-notation columns are unflattened. */
export function fromCsv(text: string): JsonValue {
  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    throw new Error("CSV needs a header row and at least one data row");
  }
  const [header, ...data] = rows;
  return data.map((cells) => {
    const flat: { [k: string]: JsonValue } = {};
    header.forEach((name, i) => {
      flat[name] = coerceCsvCell(cells[i] ?? "");
    });
    return unflattenObject(flat);
  });
}

// ---- YAML / TOML (lazy-loaded) ----

export async function toYaml(value: JsonValue): Promise<string> {
  const { stringify } = await import("yaml");
  return stringify(value, { indent: 2 });
}

export async function fromYaml(text: string): Promise<JsonValue> {
  const { parse } = await import("yaml");
  return parse(text) as JsonValue;
}

export async function toToml(value: JsonValue): Promise<string> {
  if (!isObject(value)) {
    throw new Error("TOML export needs an object at the root");
  }
  const { stringify } = await import("smol-toml");
  return stringify(value);
}

export async function fromToml(text: string): Promise<JsonValue> {
  const { parse } = await import("smol-toml");
  return JSON.parse(JSON.stringify(parse(text))) as JsonValue;
}

export type ConvertFormat = "yaml" | "csv" | "toml";

export const FORMAT_META: Record<ConvertFormat, { label: string; ext: string; mime: string }> = {
  yaml: { label: "YAML", ext: "yaml", mime: "text/yaml" },
  csv: { label: "CSV", ext: "csv", mime: "text/csv" },
  toml: { label: "TOML", ext: "toml", mime: "text/toml" },
};

export async function convertTo(format: ConvertFormat, value: JsonValue): Promise<string> {
  if (format === "yaml") return toYaml(value);
  if (format === "csv") return toCsv(value);
  return toToml(value);
}

export async function convertFrom(format: ConvertFormat, text: string): Promise<JsonValue> {
  if (format === "yaml") return fromYaml(text);
  if (format === "csv") return fromCsv(text);
  return fromToml(text);
}
