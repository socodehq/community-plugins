import { useMemo, useState } from "react";
import type { JsonValue } from "../utils/json";
import { stringifyExact, writtenNumber } from "../utils/numbers";
import { flattenObject } from "../utils/convert";

interface TableViewProps {
  data: JsonValue;
}

const ROW_STEP = 500;
const MAX_COLUMNS = 60;

type Row = { [k: string]: JsonValue };
type SortDir = "asc" | "desc";

function isObject(v: JsonValue): v is { [k: string]: JsonValue } {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** True when the document can be shown as a table (array with object rows). */
export function isTabular(data: JsonValue | null): boolean {
  return Array.isArray(data) && data.length > 0 && data.some(isObject);
}

function cellText(value: JsonValue | undefined): string {
  if (value === undefined) return "";
  if (value === null) return "null";
  if (typeof value === "object") {
    const json = stringifyExact(value);
    return json.length > 80 ? `${json.slice(0, 77)}…` : json;
  }
  return String(value);
}

function compareCells(a: JsonValue | undefined, b: JsonValue | undefined): number {
  // Missing values sort last regardless of direction's stability needs.
  if (a === undefined) return b === undefined ? 0 : 1;
  if (b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}

/** Sortable table over an array of objects — columns are flattened keys. */
export function TableView({ data }: TableViewProps) {
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [limit, setLimit] = useState(ROW_STEP);

  const { columns, rows, droppedColumns } = useMemo(() => {
    const items = data as JsonValue[];
    const rows: Row[] = items.map((item, i) =>
      isObject(item) ? flattenObject(item) : { "#value": item ?? null, "#index": i },
    );
    const cols: string[] = [];
    const seen = new Set<string>();
    let dropped = 0;
    for (const row of rows) {
      for (const key of Object.keys(row)) {
        if (seen.has(key)) continue;
        seen.add(key);
        if (cols.length < MAX_COLUMNS) cols.push(key);
        else dropped++;
      }
    }
    return { columns: cols, rows, droppedColumns: dropped };
  }, [data]);

  const sorted = useMemo(() => {
    if (!sortCol) return rows;
    const dir = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => dir * compareCells(a[sortCol], b[sortCol]));
  }, [rows, sortCol, sortDir]);

  const visible = sorted.length > limit ? sorted.slice(0, limit) : sorted;

  const handleSort = (col: string) => {
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortCol(null);
    }
  };

  return (
    <div className="tableview">
      <table className="tableview-table">
        <thead>
          <tr>
            <th className="tableview-index" aria-label="Row number">#</th>
            {columns.map((col) => (
              <th key={col}>
                <button
                  type="button"
                  className="tableview-sort"
                  onClick={() => handleSort(col)}
                  title={`Sort by ${col}`}
                >
                  {col}
                  {sortCol === col && (
                    <span className="tableview-arrow">{sortDir === "asc" ? "↑" : "↓"}</span>
                  )}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row, i) => (
            <tr key={i}>
              <td className="tableview-index">{i + 1}</td>
              {columns.map((col) => {
                const v = row[col];
                const type =
                  v === null ? "null" : v === undefined ? "missing" : typeof v;
                return (
                  <td key={col} className={`tableview-cell tableview-cell--${type}`}>
                    {writtenNumber(row, col) ?? cellText(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {(sorted.length > limit || droppedColumns > 0) && (
        <div className="tableview-more">
          {sorted.length > limit && (
            <>
              <span>
                Showing {limit.toLocaleString()} of {sorted.length.toLocaleString()} rows
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => setLimit((l) => l + ROW_STEP)}
              >
                Show {Math.min(ROW_STEP, sorted.length - limit).toLocaleString()} more
              </button>
            </>
          )}
          {droppedColumns > 0 && <span>{droppedColumns} extra columns hidden</span>}
        </div>
      )}
    </div>
  );
}
